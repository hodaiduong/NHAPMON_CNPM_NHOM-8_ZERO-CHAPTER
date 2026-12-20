
// TV3 - Đăng ký và đăng nhập ZeroChapter
// Phiên bản Frontend

const USERS_KEY = "zerochapter_demo_users";
const SESSION_KEY = "zerochapter_current_user";

// Lấy danh sách tài khoản
function getUsers() {
    return JSON.parse(localStorage.getItem(USERS_KEY) || "[]");
}

// Băm mật khẩu cục bộ
async function hashPassword(password, salt) {
    const encoder = new TextEncoder();

    const key = await crypto.subtle.importKey(
        "raw",
        encoder.encode(password),
        "PBKDF2",
        false,
        ["deriveBits"]
    );

    const hash = await crypto.subtle.deriveBits(
        {
            name: "PBKDF2",
            salt: encoder.encode(salt),
            iterations: 600000,
            hash: "SHA-256"
        },
        key,
        256
    );

    return Array.from(new Uint8Array(hash))
        .map(byte => byte.toString(16).padStart(2, "0"))
        .join("");
}

// Hiển thị thông báo
function showMessage(element, text, type) {
    element.textContent = text;
    element.className = type;
}

// ==========================
// CHỨC NĂNG ĐĂNG KÝ
// ==========================

const registerForm = document.getElementById("registerForm");

if (registerForm) {
    registerForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const name = document.getElementById("registerName").value.trim();

        const email = document.getElementById("registerEmail")
            .value.trim().toLowerCase();

        const password = document.getElementById("registerPassword").value;

        const confirmPassword = document.getElementById("confirmPassword").value;

        const message = document.getElementById("registerMessage");

        if (name.length < 2) {
            showMessage(message, "Vui lòng nhập họ tên hợp lệ!", "error");
            return;
        }

        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailPattern.test(email)) {
            showMessage(message, "Email không hợp lệ!", "error");
            return;
        }

        if (password.length < 8) {
            showMessage(message, "Mật khẩu phải có ít nhất 8 ký tự!", "error");
            return;
        }

        if (password !== confirmPassword) {
            showMessage(message, "Mật khẩu xác nhận không khớp!", "error");
            return;
        }

        const button = registerForm.querySelector("button");
        button.disabled = true;

        try {
            const salt = crypto.randomUUID();
            const passwordHash = await hashPassword(password, salt);

            const users = getUsers();

            const existingUser = users.find(
                user => user.email === email
            );

            if (existingUser) {
                showMessage(message, "Email này đã được đăng ký!", "error");
                return;
            }

            const newUser = {
                userId: crypto.randomUUID(),
                name: name,
                email: email,
                salt: salt,
                passwordHash: passwordHash,
                role: "member"
            };

            users.push(newUser);

            localStorage.setItem(
                USERS_KEY,
                JSON.stringify(users)
            );

            showMessage(
                message,
                "Đăng ký thành công!",
                "success"
            );

            registerForm.reset();

        } catch (error) {
            showMessage(message, "Không thể đăng ký tài khoản!", "error");
        } finally {
            button.disabled = false;
        }
    });
}

// ==========================
// CHỨC NĂNG ĐĂNG NHẬP
// ==========================

const loginForm = document.getElementById("loginForm");

if (loginForm) {
    loginForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const email = document.getElementById("loginEmail")
            .value.trim().toLowerCase();

        const password = document.getElementById("loginPassword").value;

        const message = document.getElementById("loginMessage");

        const button = loginForm.querySelector("button");
        button.disabled = true;

        try {
            const users = getUsers();

            const user = users.find(
                item => item.email === email
            );

            if (!user) {
                showMessage(
                    message,
                    "Email hoặc mật khẩu không chính xác!",
                    "error"
                );
                return;
            }

            if (!user.passwordHash || !user.salt) {
                showMessage(
                    message,
                    "Tài khoản cũ. Vui lòng đăng ký bằng email mới!",
                    "error"
                );
                return;
            }

            const passwordHash = await hashPassword(
                password,
                user.salt
            );

            if (passwordHash !== user.passwordHash) {
                showMessage(
                    message,
                    "Email hoặc mật khẩu không chính xác!",
                    "error"
                );
                return;
            }

            const currentUser = {
                userId: user.userId,
                name: user.name,
                email: user.email,
                role: user.role
            };

            sessionStorage.setItem(
                SESSION_KEY,
                JSON.stringify(currentUser)
            );

            showMessage(
                message,
                "Đăng nhập thành công!",
                "success"
            );

            loginForm.reset();

            setTimeout(function () {
window.location.href = "../giaodien/index.html";
            }, 1500);

        } catch (error) {
            showMessage(
                message,
                "Đã xảy ra lỗi khi đăng nhập!",
                "error"
            );
        } finally {
            button.disabled = false;
        }
    });
}

// =================================
// TV3 - CHỨC NĂNG QUÊN MẬT KHẨU
// =================================

const forgotPasswordForm =
    document.getElementById("forgotPasswordForm");

if (forgotPasswordForm) {

    forgotPasswordForm.addEventListener("submit", function (event) {

        event.preventDefault();

        const email = document.getElementById("forgotEmail")
            .value.trim().toLowerCase();

        const message = document.getElementById("forgotMessage");

        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailPattern.test(email)) {
            message.textContent = "Vui lòng nhập email hợp lệ!";
            message.className = "error";
            return;
        }

        // Mô phỏng giao diện gửi yêu cầu.
        // Backend sẽ xử lý việc gửi email thật sau.

        message.textContent =
            "Chức năng khôi phục qua email hiện chưa khả dụng.";

        message.className = "success";

        forgotPasswordForm.reset();

    });

}