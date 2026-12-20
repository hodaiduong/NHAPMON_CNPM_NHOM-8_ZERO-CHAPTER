/**
 * ZERO CHAPTER - Logic xử lý trang cá nhân (profile.js)
 */

document.addEventListener("DOMContentLoaded", async () => {

  const {api, clearSession, sessionKey} = zcSession;
  const home = "../giaodien/index.html";
  let currentUser;
  try {
    const user = await zcSession.me();
    if (!user) {
      clearSession();
      return location.replace(home + "?access=login");
    }
    currentUser = {...user, userId:user.id, source:"api"};
    sessionStorage.setItem(sessionKey, JSON.stringify(currentUser));
  } catch {
    return location.replace(home);
  }
  window.addEventListener("pageshow", event => {
    if (event.persisted) location.reload();
  });
  const role = currentUser.role === "admin" ? "Quản trị viên" : "Độc giả";
  for (const id of ["sidebarRoleBadge", "cardRoleBadge"]) {
    document.getElementById(id).textContent = role;
  }
  const accountEmail = document.getElementById("accountEmail");

  if (accountEmail) {
    accountEmail.textContent =
      currentUser?.email || "Chưa có thông tin email";
  }

  zcMenu(document.getElementById("headerUserPill"),document.getElementById("user-menu"));
  const logoutBtn = document.getElementById("logoutBtn");
  logoutBtn.hidden = false;
  logoutBtn.addEventListener("click", async () => {
    if (!confirm("Bạn có chắc chắn muốn đăng xuất không?")) return;
    logoutBtn.disabled = true;
    let failed = false;
    try {
      await api("auth/logout", "POST");
    } catch (error) {
      failed = error.status !== 401;
    }
    clearSession();
    location.replace(failed ? home + "?logout=local" : home);
  });

  const state = {
    displayName: currentUser?.name || "Khách",
    isVip: false,
    vipDaysRemaining: 0,
    vipExpireDate: "15/12/2026",
    theme: zcAppearance.current(),
    selectedGenres: ["Phiêu lưu", "Giả tưởng", "Trinh thám"],
    allGenres: [
      "Phiêu lưu",
      "Giả tưởng",
      "Trinh thám",
      "Tiên hiệp",
      "Huyền huyễn",
      "Khoa huyễn",
      "Đô thị",
      "Lịch sử",
      "Ngôn tình",
      "Kinh dị"
    ],
    purchasedStories: [
      { code: "ZC001", title: "Truyện mẫu 01", author: "Tác giả A", chapters: "Full 120 chương" },
      { code: "ZC002", title: "Truyện mẫu 02", author: "Tác giả A", chapters: "Chương 1 - 85" },
      { code: "ZC003", title: "Truyện mẫu 03", author: "Tác giả B", chapters: "Trọn bộ VIP" }
    ],
    likedComments: [
      { user: "MinhAnh_Reader", story: "Truyện mẫu 01", content: "Cốt truyện cuốn từ chương đầu tiên, dịch mượt!" },
      { user: "TuanKiet99", story: "Truyện mẫu 03", content: "Plot twist ở chương 42 thực sự không ngờ tới." }
    ],
    commentHistory: [
      { story: "Truyện mẫu 01 - Chương 15", time: "2 giờ trước", content: "Hóng chương tiếp theo quá ad ơi!" },
      { story: "Truyện mẫu 02 - Chương 8", time: "Hôm qua", content: "Bản audio đọc truyền cảm thật sự." }
    ],
    customLists: [
      { name: "Top truyện trinh thám hay nhất 2026", count: 6, visibility: "Công khai" },
      { name: "Truyện nghe audio trước khi ngủ", count: 4, visibility: "Riêng tư" }
    ],
    storyRequests: [
      { title: "Hành Trình Vô Tận", author: "Lâm Phong", status: "Đã duyệt" },
      { title: "Bóng Đêm Thành Phố Cảng", author: "Trần Vũ", status: "Đang xử lý" }
    ]
  };

  // Meta thông tin tiêu đề từng tab
  const tabMeta = {
    account: {
      eyebrow: "TÀI KHOẢN",
      title: "Thông tin tài khoản",
      desc: "Quản lý gu đọc, tên hiển thị, giao diện màu sắc và mật khẩu của bạn."
    },
    purchased: {
      eyebrow: "GIAO DỊCH",
      title: "Truyện đã mua",
      desc: "Danh sách các bộ truyện và chương lẻ bạn đã mở khóa trên ZERO CHAPTER."
    },
    "liked-comments": {
      eyebrow: "TƯƠNG TÁC",
      title: "Bình luận yêu thích",
      desc: "Các bình luận hay từ cộng đồng mà bạn đã nhấn yêu thích."
    },
    "comment-history": {
      eyebrow: "HOẠT ĐỘNG",
      title: "Lịch sử bình luận",
      desc: "Toàn bộ bình luận bạn đã đăng dưới các chương truyện."
    },
    "my-lists": {
      eyebrow: "BỘ SƯU TẬP",
      title: "Danh sách truyện của tôi",
      desc: "Quản lý các danh sách đề cử truyện do chính bạn tổng hợp."
    },
    requests: {
      eyebrow: "ĐÓNG GÓP",
      title: "Yêu cầu truyện của tôi",
      desc: "Theo dõi tiến độ các đầu truyện bạn đã đề xuất đội ngũ biên tập bổ sung."
    }
  };

  // 2. Hàm hiển thị thông báo Toast
  let toastTimer = null;
  function showToast(message) {
    const toast = document.getElementById("toast");
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove("show");
    }, 2800);
  }

  // 3. Quản lý Giao diện màu sắc (3 Theme: forest, indigo, cosmic)
  function applyTheme(themeName,save=true) {
    state.theme = themeName;
    zcAppearance.apply(themeName,save);
    const toggle=document.getElementById("cycleThemeBtn");
    toggle.textContent=themeName==="cosmic"?"☀":"☾";
    toggle.setAttribute("aria-pressed",String(themeName==="cosmic"));

    document.querySelectorAll(".theme-option").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.themeChoice === themeName);
    });
  }

  applyTheme(state.theme,false);
  window.addEventListener("storage",()=>applyTheme(zcAppearance.current(),false));
  window.addEventListener("pageshow",e=>{if(e.persisted)location.reload()});

  document.querySelectorAll(".theme-option").forEach((btn) => {
    btn.addEventListener("click", () => {
      const chosen = btn.dataset.themeChoice;
      applyTheme(chosen);
      const labelMap = {
        forest: "Sáng",
        indigo: "Trắng Sáng & Indigo",
        cosmic: "Tối"
      };
      showToast(`Đã chuyển sang giao diện: ${labelMap[chosen]}`);
    });
  });

  document.getElementById("cycleThemeBtn").addEventListener("click", () => {
    const order = ["forest", "cosmic"];
    const nextTheme = order[(order.indexOf(state.theme) + 1) % order.length];
    applyTheme(nextTheme);
    showToast("Đã đổi bảng màu giao diện!");
  });

  // 4. Điều hướng Tabs trên Sidebar
  const navButtons = document.querySelectorAll(".nav-item[data-tab]");
  const tabPanels = document.querySelectorAll(".tab-panel");

  navButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetTab = btn.dataset.tab;

      navButtons.forEach((b) => {
        b.classList.remove("active");
        const arrow = b.querySelector("span:last-child");
        if (arrow && arrow.textContent === "›") arrow.remove();
      });

      btn.classList.add("active");
      const arrowSpan = document.createElement("span");
      arrowSpan.textContent = "›";
      btn.appendChild(arrowSpan);

      tabPanels.forEach((panel) => {
        panel.classList.toggle("active", panel.id === `tab-${targetTab}`);
      });

      const meta = tabMeta[targetTab];
      if (meta) {
        document.getElementById("pageEyebrow").textContent = meta.eyebrow;
        document.getElementById("pageTitle").textContent = meta.title;
        document.getElementById("pageDesc").textContent = meta.desc;
      }
    });
  });

  // 5. Đồng bộ tên hiển thị & Avatar
  function syncUserDisplay() {
    const name = state.displayName.trim() || "Khách";
    const initial = name.charAt(0).toUpperCase();
    const shortName = name.length > 13 ? name.slice(0, 12) + "..." : name;

    document.getElementById("headerUsername").textContent = shortName;
    document.getElementById("sidebarUsername").textContent = name;
    document.getElementById("cardDisplayName").textContent = name;

    ["headerAvatar", "sidebarAvatar", "mainAvatar", "cardAvatar"].forEach((id) => {
      document.getElementById(id).textContent = initial;
    });
  }
  syncUserDisplay();
  document.getElementById("displayNameInput").value = state.displayName;
  document.getElementById("profileForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const newName = document.getElementById("displayNameInput").value.trim();
    if (newName.length < 2 || newName.length > 100) return showToast("Tên cần từ 2 đến 100 ký tự.");
    try {
      await api("profile", "PUT", {name:newName});
    } catch {return showToast("Không lưu được tên. Vui lòng kiểm tra phiên đăng nhập.");}
    state.displayName = currentUser.name = newName;
    sessionStorage.setItem(sessionKey, JSON.stringify(currentUser));
    syncUserDisplay();
    showToast("Đã lưu tên hiển thị mới!");
  });

  // 6. Gu đọc (Thể loại yêu thích)
  function renderGenres() {
    const container = document.getElementById("genreContainer");
    container.innerHTML = "";
    state.allGenres.forEach((genre) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "genre-chip" + (state.selectedGenres.includes(genre) ? " selected" : "");
      chip.textContent = genre;
      chip.addEventListener("click", () => {
        if (state.selectedGenres.includes(genre)) {
          state.selectedGenres = state.selectedGenres.filter((g) => g !== genre);
        } else {
          state.selectedGenres.push(genre);
        }
        renderGenres();
      });
      container.appendChild(chip);
    });
  }

  renderGenres();

  document.getElementById("saveGenresBtn").addEventListener("click", () => {
    showToast(`Đã lưu ${state.selectedGenres.length} thể loại vào Gu đọc!`);
  });

  // 7. Đổi mật khẩu
  document.getElementById("passwordForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const newPass = document.getElementById("newPass").value;
    if (newPass.length < 8) {
      showToast("Mật khẩu mới cần tối thiểu 8 ký tự.");
      return;
    }
    try {
      await api("profile/password", "PUT", {
        oldPassword:document.getElementById("oldPass").value, password:newPass
      });
    } catch (error) {
      return showToast(error.status === 403 ? "Mật khẩu hiện tại chưa đúng." : "Không đổi được mật khẩu. Kiểm tra mật khẩu mới và phiên đăng nhập.");
    }
    e.target.reset();
    showToast("Cập nhật mật khẩu thành công!");
  });

  // 8. Gia hạn VIP & Kiểm tra quyền đổi Avatar
  const vipModal = document.getElementById("vipModal");

  document.getElementById("openVipModalBtn").addEventListener("click", () => {
    vipModal.classList.add("open");
  });

  document.getElementById("closeVipModalBtn").addEventListener("click", () => {
    vipModal.classList.remove("open");
  });

  vipModal.addEventListener("click", (e) => {
    if (e.target === vipModal) vipModal.classList.remove("open");
  });

  document.querySelectorAll(".vip-plan-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const addDays = parseInt(btn.dataset.days, 10);
      state.isVip = true;
      state.vipDaysRemaining += addDays;

      const expireDate = new Date(2026, 11, 15);
      expireDate.setDate(expireDate.getDate() + state.vipDaysRemaining);
      const formatted = expireDate.toLocaleDateString("vi-VN");

      document.getElementById("vipExpireText").textContent = `${formatted} (còn ${state.vipDaysRemaining} ngày)`;
      ["sidebarRoleBadge", "cardRoleBadge"].forEach((id) => {
        const badge = document.getElementById(id);
        badge.textContent = role + " · VIP";
        badge.classList.add("vip");
      });

      vipModal.classList.remove("open");
      showToast(`Gia hạn VIP thành công (+${addDays} ngày)!`);
    });
  });

  document.getElementById("changeAvatarBtn").addEventListener("click", () => {
    if (!state.isVip) {
      showToast("Chỉ thành viên VIP còn hạn mới được đổi ảnh đại diện!");
      return;
    }
    showToast("Đang mở trình tải lên ảnh đại diện VIP...");
  });

  // 9. Render dữ liệu các tab phụ
  function renderSubTabs() {
    // Truyện đã mua
    const purchasedEl = document.getElementById("purchasedList");
    purchasedEl.innerHTML = state.purchasedStories
      .map(
        (item) => `
      <div class="story-card">
        <div class="story-cover">${item.code}</div>
        <div>
          <div style="font-weight:700; font-size:14.5px;">${item.title}</div>
          <div class="muted-text" style="font-size:12.5px;">${item.author}</div>
          <div style="font-size:12px; color:var(--accent); font-weight:600; margin-top:6px;">${item.chapters}</div>
        </div>
      </div>`
      )
      .join("");

    // Bình luận yêu thích
    document.getElementById("likedCommentsList").innerHTML = state.likedComments
      .map(
        (c) => `
      <div class="comment-item">
        <div style="font-size:12.5px; color:var(--accent); font-weight:700;">${c.user} • ${c.story}</div>
        <div style="font-size:13.5px; margin-top:4px;">"${c.content}"</div>
      </div>`
      )
      .join("");

    // Lịch sử bình luận
    document.getElementById("commentHistoryList").innerHTML = state.commentHistory
      .map(
        (c) => `
      <div class="comment-item">
        <div class="row-between" style="font-size:12.5px;">
          <strong style="color:var(--accent);">${c.story}</strong>
          <span class="muted-text">${c.time}</span>
        </div>
        <div style="font-size:13.5px; margin-top:4px;">${c.content}</div>
      </div>`
      )
      .join("");

    // Danh sách truyện của tôi
    document.getElementById("customListsContainer").innerHTML = state.customLists
      .map(
        (list) => `
      <div class="comment-item">
        <div style="font-weight:700; font-size:14.5px;">${list.name}</div>
        <div class="muted-text" style="font-size:12.5px; margin-top:4px;">${list.count} truyện • ${list.visibility}</div>
      </div>`
      )
      .join("");

    // Lịch sử yêu cầu truyện
    document.getElementById("requestHistoryList").innerHTML = state.storyRequests
      .map(
        (req) => `
      <div class="comment-item row-between">
        <div>
          <div style="font-weight:700; font-size:14px;">${req.title}</div>
          <div class="muted-text" style="font-size:12.5px;">Tác giả: ${req.author}</div>
        </div>
        <span style="font-size:12px; font-weight:700; color:var(--accent);">${req.status}</span>
      </div>`
      )
      .join("");
  }

  renderSubTabs();

  // Thêm danh sách truyện mới
  document.getElementById("addCustomListBtn").addEventListener("click", () => {
    const newIndex = state.customLists.length + 1;
    state.customLists.unshift({
      name: `Danh sách tuyển chọn #${newIndex}`,
      count: 0,
      visibility: "Công khai"
    });
    renderSubTabs();
    showToast("Đã tạo danh sách truyện mới!");
  });

  // Gửi yêu cầu truyện mới
  document.getElementById("requestStoryForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const title = document.getElementById("reqTitle").value.trim();
    const author = document.getElementById("reqAuthor").value.trim();
    if (!title || !author) return;

    state.storyRequests.unshift({
      title,
      author,
      status: "Đang xử lý"
    });
    e.target.reset();
    renderSubTabs();
    showToast("Đã gửi yêu cầu truyện đến ZERO CHAPTER!");
  });

  // Thông báo & Tìm kiếm nhanh trên Header
  document.getElementById("notifBtn").addEventListener("click", () => {
    document.getElementById("notifCount").style.display = "none";
    showToast("Bạn có 1 thông báo: Chào mừng đến với ZERO CHAPTER!");
  });

  const search=document.getElementById("globalSearchInput");
  function findStories(){
    const q=search.value.trim();
    location.assign("../giaodien/index.html"+(q?"?q="+encodeURIComponent(q)+"#results":"#library"));
  }
  document.getElementById("globalSearchBtn").addEventListener("click",findStories);
  search.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.isComposing)findStories()});
});
