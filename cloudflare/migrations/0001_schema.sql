
-- =====================================================
-- ZEROCHAPTER DATABASE
-- SQLite
-- 9 TABLES
-- =====================================================




-- 1. TRUYEN
CREATE TABLE IF NOT EXISTS TRUYEN (
    MaTruyen INTEGER PRIMARY KEY AUTOINCREMENT,
    TenTruyen TEXT NOT NULL,
    createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    MoTa TEXT,
    AnhBia TEXT,
    TrangThai TEXT NOT NULL DEFAULT 'DANG_TIEN_HANH'
        CHECK (TrangThai IN (
            'DANG_TIEN_HANH',
            'HOAN_THANH',
            'TAM_NGUNG'
        ))
);


-- 2. CHUONG
CREATE TABLE IF NOT EXISTS CHUONG (
    MaChuong INTEGER PRIMARY KEY AUTOINCREMENT,
    MaTruyen INTEGER NOT NULL,
    SoChuong REAL NOT NULL,
    NoiDungChu TEXT,

    FOREIGN KEY (MaTruyen)
        REFERENCES TRUYEN(MaTruyen)
        ON DELETE CASCADE,

    UNIQUE (MaTruyen, SoChuong),
    UNIQUE (MaChuong, MaTruyen),
    CHECK (SoChuong >= 0)
);


-- 3. ANH_CHUONG
CREATE TABLE IF NOT EXISTS ANH_CHUONG (
    MaAnh INTEGER PRIMARY KEY AUTOINCREMENT,
    MaChuong INTEGER NOT NULL,
    SoTrang INTEGER NOT NULL,
    DuongDanAnh TEXT NOT NULL,

    FOREIGN KEY (MaChuong)
        REFERENCES CHUONG(MaChuong)
        ON DELETE CASCADE,

    UNIQUE (MaChuong, SoTrang),
    CHECK (SoTrang > 0)
);


-- 4. THELOAI
CREATE TABLE IF NOT EXISTS THELOAI (
    MaTheLoai INTEGER PRIMARY KEY AUTOINCREMENT,
    TenTheLoai TEXT NOT NULL UNIQUE,
    MoTa TEXT
);


-- 5. TRUYEN_THELOAI
CREATE TABLE IF NOT EXISTS TRUYEN_THELOAI (
    MaTruyen INTEGER NOT NULL,
    MaTheLoai INTEGER NOT NULL,

    PRIMARY KEY (MaTruyen, MaTheLoai),

    FOREIGN KEY (MaTruyen)
        REFERENCES TRUYEN(MaTruyen)
        ON DELETE CASCADE,

    FOREIGN KEY (MaTheLoai)
        REFERENCES THELOAI(MaTheLoai)
        ON DELETE CASCADE
);


-- 6. TACGIA
CREATE TABLE IF NOT EXISTS TACGIA (
    MaTacGia INTEGER PRIMARY KEY AUTOINCREMENT,
    ButDanh TEXT NOT NULL UNIQUE
);


-- 7. TRUYEN_TACGIA
CREATE TABLE IF NOT EXISTS TRUYEN_TACGIA (
    MaTruyen INTEGER NOT NULL,
    MaTacGia INTEGER NOT NULL,

    PRIMARY KEY (MaTruyen, MaTacGia),

    FOREIGN KEY (MaTruyen)
        REFERENCES TRUYEN(MaTruyen)
        ON DELETE CASCADE,

    FOREIGN KEY (MaTacGia)
        REFERENCES TACGIA(MaTacGia)
        ON DELETE CASCADE
);


-- 8. NGUOIDUNG
CREATE TABLE IF NOT EXISTS NGUOIDUNG (
    MaNguoiDung INTEGER PRIMARY KEY AUTOINCREMENT,
    TenDangNhap TEXT NOT NULL UNIQUE,
    MatKhau TEXT NOT NULL,
    HoTen TEXT NOT NULL
);


-- 9. LICHSUDOC
CREATE TABLE IF NOT EXISTS LICHSUDOC (
    MaNguoiDung INTEGER NOT NULL,
    MaTruyen INTEGER NOT NULL,
    MaChuong INTEGER NOT NULL,
    ThoiGianDoc TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (MaNguoiDung, MaTruyen),

    FOREIGN KEY (MaNguoiDung)
        REFERENCES NGUOIDUNG(MaNguoiDung)
        ON DELETE CASCADE,

    FOREIGN KEY (MaTruyen)
        REFERENCES TRUYEN(MaTruyen)
        ON DELETE CASCADE,

    FOREIGN KEY (MaChuong, MaTruyen)
        REFERENCES CHUONG(MaChuong, MaTruyen)
        ON DELETE CASCADE
);


-- =====================================================
-- INDEXES
-- =====================================================

CREATE INDEX IF NOT EXISTS idx_chuong_matr
ON CHUONG(MaTruyen);

CREATE INDEX IF NOT EXISTS idx_anhchuong_machuong
ON ANH_CHUONG(MaChuong);

CREATE INDEX IF NOT EXISTS idx_truyentheloai_matheloai
ON TRUYEN_THELOAI(MaTheLoai);

CREATE INDEX IF NOT EXISTS idx_truyentacgia_matacgia
ON TRUYEN_TACGIA(MaTacGia);

CREATE INDEX IF NOT EXISTS idx_lichsudoc_machuong
ON LICHSUDOC(MaChuong);

CREATE INDEX IF NOT EXISTS idx_truyen_tentruyen
ON TRUYEN(TenTruyen);

CREATE TABLE favorites(
  uid INTEGER NOT NULL REFERENCES NGUOIDUNG(MaNguoiDung) ON DELETE CASCADE,
  story INTEGER NOT NULL REFERENCES TRUYEN(MaTruyen) ON DELETE CASCADE,
  PRIMARY KEY(uid,story)
);
CREATE TABLE sessions(
  tokenHash TEXT PRIMARY KEY,
  uid INTEGER NOT NULL REFERENCES NGUOIDUNG(MaNguoiDung) ON DELETE CASCADE,
  expires INTEGER NOT NULL
);
CREATE INDEX session_user ON sessions(uid);
CREATE INDEX session_expiry ON sessions(expires);
