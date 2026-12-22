"""Run in backend with Playwright and Chromium installed. No external requests."""
import os
from pathlib import Path
from unittest.mock import patch

import httpx
from playwright.sync_api import sync_playwright
from test_auth import AuthTest, USER

ROOT = Path(__file__).resolve().parents[1] / "frontend"
ORIGIN = "http://localhost:5500"


def check(browser, width):
    fixture = AuthTest()
    fixture.setUp()
    page = browser.new_page(viewport={"width": width, "height": 810})
    page.set_default_timeout(5000)
    statuses = []
    original = httpx.Client.send

    def verify(client, request, **kwargs):
        if request.url.path == "/auth/v1/verify":
            import json
            data = json.loads(request.content)
            assert data["type"] == "recovery" and data["email"] == USER["email"]
            if data["token"] != "01234567":
                return httpx.Response(400, json={"msg": "invalid"}, request=request)
        return original(client, request, **kwargs)

    def route(r):
        url = r.request.url
        if url.startswith("http://127.0.0.1:5000/api/auth/"):
            headers = {"Access-Control-Allow-Origin": ORIGIN,
                       "Access-Control-Allow-Headers": "content-type",
                       "Access-Control-Allow-Methods": "POST, OPTIONS"}
            if r.request.method == "OPTIONS":
                return r.fulfill(status=204, headers=headers)
            result = fixture.client.post(url.split("5000", 1)[1], json=r.request.post_data_json)
            statuses.append(result.status_code)
            return r.fulfill(status=result.status_code, headers=headers, json=result.json)
        if url.startswith("http://127.0.0.1:5000/api/"):
            return r.fulfill(json=[], headers={"Access-Control-Allow-Origin": ORIGIN})
        if url.startswith((ORIGIN + "/login/", ORIGIN + "/giaodien/")):
            file = ROOT / url.split("?", 1)[0].removeprefix(ORIGIN + "/")
            if file.is_file():
                return r.fulfill(path=file)
        return r.fulfill(status=204)

    try:
        with patch.object(httpx.Client, "send", verify):
            page.route("**/*", route)
            page.clock.install()
            for url, message in [("/login/register.html", "#registerMessage"),
                                 ("/giaodien/index.html?access=register", "#loginMessage")]:
                page.goto(ORIGIN + url)
                page.fill("#registerName", "Reader")
                page.fill("#registerEmail", USER["email"])
                page.fill("#registerPassword", "ExampleOld!")
                page.fill("#confirmPassword", "ExampleOld!")
                page.click("#registerForm button[type=submit]")
                page.locator(message).filter(has_text="thư xác nhận").wait_for()
                assert not page.evaluate("zcSession.hasSession()")
            assert statuses == [201, 201], statuses
            assert [path for _, path, _ in fixture.calls] == ["/auth/v1/signup"] * 2
            page.goto(ORIGIN + "/login/login.html#type=signup&access_token=mock")
            assert page.url == ORIGIN + "/login/login.html"
            assert not page.evaluate("zcSession.hasSession()")
            statuses.clear()
            page.goto(ORIGIN + "/login/forgot-password.html")
            if width == 360:
                page.click("#theme")
            page.click("#back")
            page.wait_for_selector("#access[open] #loginEmail")
            assert page.url == ORIGIN + "/giaodien/index.html"
            box = page.locator("#access").bounding_box()
            assert abs(box["x"] + box["width"] / 2 - width / 2) < 2
            page.click("#loginForm a")
            page.fill("#forgotEmail", USER["email"])
            page.click("#submitRecovery")
            page.wait_for_selector("#otp")
            assert page.is_disabled("#retry") and statuses == [202]
            assert page.evaluate("document.body.scrollWidth <= window.innerWidth")
            page.click("[data-toggle=newPassword]")
            assert page.get_attribute("#newPassword", "type") == "text"
            page.click("#changeEmail")
            page.click("#submitRecovery")
            assert statuses == [202]
            page.clock.fast_forward(61000)
            page.click("#retry")
            page.wait_for_function('document.querySelector("#retry").disabled && !document.querySelector("#submitRecovery").disabled')
            page.fill("#otp", "000000")
            page.fill("#newPassword", "Example123!")
            page.fill("#confirmPassword", "Example124!")
            page.click("#submitRecovery")
            assert "khớp" in page.inner_text("#forgotMessage") and statuses == [202, 202]
            page.fill("#confirmPassword", "Example123!")
            page.click("#submitRecovery")
            page.get_by_text("Mã sai", exact=False).wait_for()
            assert not any(method == "PUT" for method, _, _ in fixture.calls)
            page.fill("#otp", "01234567")
            page.click("#submitRecovery")
            page.get_by_text("Đã đổi mật khẩu").wait_for()
            page.click("#back")
            page.wait_for_selector("#access[open] #loginEmail")
            page.fill("#loginEmail", USER["email"])
            for password, expected in [("ExampleOld!", 401), ("Example123!", 200)]:
                page.fill("#loginPassword", password)
                with page.expect_response(lambda res: res.url.endswith("/auth/login") and res.request.method == "POST") as login:
                    page.click("#loginForm button[type=submit]")
                assert login.value.status == expected
            assert statuses == [202, 202, 400, 200, 401, 200], statuses
            print(width, statuses)
    finally:
        page.close()
        fixture.doCleanups()


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        for width in (360, 1280):
            check(browser, width)
        browser.close()
