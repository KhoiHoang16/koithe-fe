-- ============================================================================
-- SEED REALISTIC BUSINESS & REPORT DATA (2024 - 2026)
-- Mục đích: Cung cấp dữ liệu đơn hàng, chi tiết món, topping, giao dịch thanh toán,
--           khách hàng và phiếu nhập kho thực tế để trang Báo cáo & Thống kê
--           (Hôm nay, Hôm qua, 7 ngày, Tháng, Quý, Năm, Ma trận Sản phẩm, Khung giờ,
--            Kênh bán POS/Online, Phương thức thanh toán, Đơn hủy) hiển thị đầy đủ.
-- Chạy lại an toàn (Idempotent).
-- ============================================================================

BEGIN;

-- 1. Dọn dữ liệu seed đơn hàng cũ (nếu chạy lại script) để tránh trùng mã hiển thị
DELETE FROM giao_dich_thanh_toan
WHERE ma_don_hang IN (
  SELECT id FROM don_hang
  WHERE ma_hien_thi_don LIKE 'DH-2024-%'
     OR ma_hien_thi_don LIKE 'DH-2025-%'
     OR ma_hien_thi_don LIKE 'DH-2026-%'
);

DELETE FROM don_hang
WHERE ma_hien_thi_don LIKE 'DH-2024-%'
   OR ma_hien_thi_don LIKE 'DH-2025-%'
   OR ma_hien_thi_don LIKE 'DH-2026-%';

-- 2. Bổ sung danh sách khách hàng thành viên thực tế
INSERT INTO khach_hang (so_dien_thoai, ho_va_ten, email, diem_tich_luy, hang_thanh_vien, da_xac_thuc)
VALUES
  ('0904567890', 'Trần Minh Quân', 'quan.tran@gmail.com', 320, 'BAC', TRUE),
  ('0905678901', 'Nguyễn Thảo Vy', 'thaovy.nguyen@gmail.com', 1250, 'KIM_CUONG', TRUE),
  ('0906789012', 'Lê Hoàng Nam', 'hoangnam.le@gmail.com', 680, 'VANG', TRUE),
  ('0907890123', 'Phạm Ngọc Ánh', 'ngocanh.pham@gmail.com', 410, 'BAC', TRUE),
  ('0908901234', 'Võ Quốc Bảo', 'quocbao.vo@gmail.com', 890, 'VANG', TRUE),
  ('0912345678', 'Đặng Thu Hà', 'thuha.dang@gmail.com', 1540, 'KIM_CUONG', TRUE),
  ('0913456789', 'Bùi Gia Huy', 'giahuy.bui@gmail.com', 190, 'DONG', TRUE),
  ('0914567890', 'Đoàn Khánh Linh', 'khanhlinh.doan@gmail.com', 520, 'VANG', TRUE),
  ('0915678901', 'Huỳnh Thanh Tùng', 'thanhtung.huynh@gmail.com', 95, 'DONG', TRUE),
  ('0916789012', 'Ngô Phương Thảo', 'phuongthao.ngo@gmail.com', 770, 'VANG', TRUE),
  ('0917890123', 'Lý Minh Khang', 'minhkhang.ly@gmail.com', 340, 'BAC', TRUE),
  ('0918901234', 'Trương Bảo Ngọc', 'baongoc.truong@gmail.com', 1120, 'KIM_CUONG', TRUE)
ON CONFLICT (so_dien_thoai) DO NOTHING;

SELECT setval('khach_hang_id_seq', (SELECT COALESCE(MAX(id), 1) FROM khach_hang));

-- 3. Đảm bảo tồn kho biến thể & topping dồi dào cho hoạt động bán hàng
UPDATE bien_the_san_pham SET so_luong_ton = 280, con_hang = TRUE WHERE deleted_at IS NULL;
UPDATE topping SET so_luong_ton = 350, con_hang = TRUE WHERE deleted_at IS NULL;

-- 4. Bổ sung phiếu nhập kho mẫu cho 4 Quý năm 2026 
DELETE FROM phieu_nhap_hang WHERE ma_phieu_nhap LIKE 'PN-2026-00%';

INSERT INTO phieu_nhap_hang (ma_phieu_nhap, ma_nha_cung_cap, ma_nguoi_nhap, tong_tien, ghi_chu, trang_thai, ngay_nhap, created_at, updated_at)
VALUES
  ('PN-2026-001', 1, 2, 4850000.00, 'Nhập nguyên liệu trà & trân châu đầu Quý 1/2026', 'DA_NHAP_KHO', '2026-01-05 08:30:00+07', '2026-01-05 08:30:00+07', '2026-01-05 08:30:00+07'),
  ('PN-2026-002', 2, 2, 6200000.00, 'Nhập cốt trà đào, vải & matcha cao điểm hè Quý 2/2026', 'DA_NHAP_KHO', '2026-04-08 09:00:00+07', '2026-04-08 09:00:00+07', '2026-04-08 09:00:00+07'),
  ('PN-2026-003', 3, 2, 7150000.00, 'Nhập sữa tươi, kem phô mai & bột matcha Quý 3/2026', 'DA_NHAP_KHO', '2026-07-10 08:45:00+07', '2026-07-10 08:45:00+07', '2026-07-10 08:45:00+07'),
  ('PN-2026-004', 1, 2, 8400000.00, 'Nhập nguyên liệu mùa lễ hội cuối năm Quý 4/2026', 'DA_NHAP_KHO', '2026-11-25 09:15:00+07', '2026-11-25 09:15:00+07', '2026-11-25 09:15:00+07');

INSERT INTO chi_tiet_phieu_nhap (ma_phieu_nhap, ma_bien_the, ma_topping, ten_mat_hang, don_vi_tinh, so_luong, don_gia_nhap, thanh_tien)
SELECT p.id, 2::BIGINT, NULL::BIGINT, 'Cốt Trà sữa trân châu (Size M)', 'Ly định mức', 250, 19400.00, 4850000.00
FROM phieu_nhap_hang p WHERE p.ma_phieu_nhap = 'PN-2026-001'
UNION ALL
SELECT p.id, 20::BIGINT, NULL::BIGINT, 'Cốt Trà đào cam sả (Size M)', 'Ly định mức', 310, 20000.00, 6200000.00
FROM phieu_nhap_hang p WHERE p.ma_phieu_nhap = 'PN-2026-002'
UNION ALL
SELECT p.id, 5::BIGINT, NULL::BIGINT, 'Bột Trà sữa Matcha Nhật Bản (Size M)', 'Ly định mức', 325, 22000.00, 7150000.00
FROM phieu_nhap_hang p WHERE p.ma_phieu_nhap = 'PN-2026-003'
UNION ALL
SELECT p.id, NULL::BIGINT, 1::BIGINT, 'Trân châu đen hoàng kim', 'Phần', 1200, 7000.00, 8400000.00
FROM phieu_nhap_hang p WHERE p.ma_phieu_nhap = 'PN-2026-004';

-- 5. Sinh dữ liệu đơn hàng kinh doanh thực tế từ 2024 -> 17/12/2026
DO $$
DECLARE
  v_customer_ids BIGINT[];
  v_customer_names TEXT[];
  v_customer_phones TEXT[];
  v_addresses TEXT[] := ARRAY[
    '120 Ngô Đức Kế, P. Bến Nghé, Quận 1, TP.HCM',
    '45 Nguyễn Huệ, P. Bến Nghé, Quận 1, TP.HCM',
    '218 Pasteur, P. Võ Thị Sáu, Quận 3, TP.HCM',
    '88 Cách Mạng Tháng 8, Quận 3, TP.HCM',
    '152 Điện Biên Phủ, P. Đa Kao, Quận 1, TP.HCM',
    '34 Lê Văn Sỹ, Quận Phú Nhuận, TP.HCM',
    '720A Điện Biên Phủ, Vinhomes Central Park, Bình Thạnh, TP.HCM',
    '19 Nguyễn Thị Minh Khai, Quận 1, TP.HCM',
    '101 Tôn Dật Tiên, Phú Mỹ Hưng, Quận 7, TP.HCM',
    '240 Phan Xích Long, Quận Phú Nhuận, TP.HCM'
  ];
  v_sugars TEXT[] := ARRAY['30%', '50%', '70%', '100%'];
  v_ices TEXT[] := ARRAY['30%', '50%', '70%', '100%'];
  v_notes TEXT[] := ARRAY['', '', '', 'Ít ngọt, khuấy đều', 'Để riêng đá giúp mình', 'Thêm nhiều trân châu', 'Giao giờ nghỉ trưa', ''];
  -- Giờ cao điểm F&B thực tế (7h -> 21h, tập trung 11h-13h và 18h-20h)
  v_hours INT[] := ARRAY[
    7, 8, 8, 9, 9, 10,
    11, 11, 11, 12, 12, 12, 12, 13, 13,
    14, 14, 15, 15, 16, 16, 17,
    18, 18, 18, 19, 19, 19, 20, 20, 21
  ];
  -- Trọng số độ phổ biến của 11 sản phẩm để tạo bảng xếp hạng Top 1 -> Top 11 rõ nét
  v_base_products INT[] := ARRAY[
    1, 1, 1, 1, 1, 1, 1,       -- #1 Tra sua tran chau
    2, 2, 2, 2, 2, 2,          -- #2 Tra sua matcha
    7, 7, 7, 7, 7,             -- #3 Tra dao cam sa
    10, 10, 10, 10,            -- #4 Da xay matcha
    4, 4, 4, 4,                -- #5 Ca phe sua da
    3, 3, 3,                   -- #6 Tra sua khoai mon
    9, 9, 9,                   -- #7 Da xay cookies
    8, 8,                      -- #8 Tra vai
    6, 6,                      -- #9 Bac xiu
    11, 11,                    -- #10 Banh flan
    5                          -- #11 Ca phe den
  ];
  v_summer_products INT[] := ARRAY[7, 7, 8, 8, 10, 10, 9];
  v_morning_products INT[] := ARRAY[4, 4, 5, 6];

  v_seq_2024 INT := 0;
  v_seq_2025 INT := 0;
  v_seq_2026 INT := 0;

  rec RECORD;
  v_seq INT;
  v_code TEXT;
  v_ts TIMESTAMPTZ;
  v_channel TEXT;
  v_service TEXT;
  v_status TEXT;
  v_payment_method TEXT;
  v_payment_status TEXT;
  v_cust_idx INT;
  v_cust_id BIGINT;
  v_cust_name TEXT;
  v_cust_phone TEXT;
  v_addr TEXT;
  v_table_id BIGINT;
  v_cashier_id BIGINT;
  v_shift_id BIGINT;
  v_voucher_id BIGINT;

  v_order_id BIGINT;
  v_line_id BIGINT;
  v_items_count INT;
  v_item_idx INT;
  v_prod_id INT;
  v_size TEXT;
  v_variant_id BIGINT;
  v_unit_price NUMERIC(12,2);
  v_qty INT;
  v_top_id BIGINT;
  v_top_price NUMERIC(12,2);
  v_top_qty INT;
  v_line_unit NUMERIC(12,2);
  v_line_total NUMERIC(12,2);
  v_merch_total NUMERIC(12,2);
  v_discount NUMERIC(12,2);
  v_payable NUMERIC(12,2);
  v_rand DOUBLE PRECISION;
  v_hour INT;
  v_min INT;
BEGIN
  PERFORM setseed(0.202612);
  SELECT array_agg(id ORDER BY id),
         array_agg(COALESCE(ho_va_ten, 'Khách lẻ') ORDER BY id),
         array_agg(so_dien_thoai ORDER BY id)
  INTO v_customer_ids, v_customer_names, v_customer_phones
  FROM khach_hang
  WHERE deleted_at IS NULL;

  -- Tạo bảng tạm danh sách lịch trình các đơn hàng từ 2024 đến 17/12/2026
  CREATE TEMP TABLE tmp_order_plan (
    plan_id SERIAL PRIMARY KEY,
    order_date DATE NOT NULL,
    fixed_hour INT,
    fixed_min INT,
    fixed_status TEXT,
    min_items INT NOT NULL DEFAULT 1,
    max_items INT NOT NULL DEFAULT 4
  ) ON COMMIT DROP;

  -- A. NĂM 2024 (12 tháng, tăng trưởng đều theo quý, ~132 đơn quy mô nhóm/văn phòng)
  FOR rec IN
    SELECT m AS month_num,
           CASE
             WHEN m IN (1, 2, 3) THEN 9 + (m - 1)      -- Q1: 9, 10, 11 (30 đơn)
             WHEN m IN (4, 5, 6) THEN 11 + (m - 4)     -- Q2: 11, 12, 13 (36 đơn)
             WHEN m IN (7, 8, 9) THEN 11 + (m - 7)     -- Q3: 11, 12, 13 (36 đơn)
             ELSE 12 + (m - 10)                        -- Q4: 12, 13, 14 (39 đơn)
           END AS cnt
    FROM generate_series(1, 12) AS m
  LOOP
    INSERT INTO tmp_order_plan (order_date, min_items, max_items)
    SELECT make_date(2024, rec.month_num, LEAST(28, 1 + ((i * 27) / rec.cnt))), 2, 4
    FROM generate_series(1, rec.cnt) AS i;
  END LOOP;

  -- B. NĂM 2025 (12 tháng, tăng trưởng ~38% so với 2024, ~192 đơn)
  FOR rec IN
    SELECT m AS month_num,
           CASE
             WHEN m IN (1, 2, 3) THEN 13 + (m - 1)     -- Q1: 13, 14, 15 (42 đơn)
             WHEN m IN (4, 5, 6) THEN 16 + (m - 4)     -- Q2: 16, 17, 18 (51 đơn)
             WHEN m IN (7, 8, 9) THEN 16 + (m - 7)     -- Q3: 16, 17, 18 (51 đơn)
             ELSE 17 + (m - 10)                        -- Q4: 17, 18, 19 (54 đơn)
           END AS cnt
    FROM generate_series(1, 12) AS m
  LOOP
    INSERT INTO tmp_order_plan (order_date, min_items, max_items)
    SELECT make_date(2025, rec.month_num, LEAST(28, 1 + ((i * 27) / rec.cnt))), 2, 4
    FROM generate_series(1, rec.cnt) AS i;
  END LOOP;

  -- C. NĂM 2026: Tháng 1 -> Tháng 10 (Tăng trưởng mạnh mùa hè Q2-Q3 & đầu Q4)
  FOR rec IN
    SELECT m AS month_num,
           CASE m
             WHEN 1 THEN 19
             WHEN 2 THEN 20
             WHEN 3 THEN 22
             WHEN 4 THEN 24
             WHEN 5 THEN 26
             WHEN 6 THEN 28
             WHEN 7 THEN 29
             WHEN 8 THEN 30
             WHEN 9 THEN 27
             WHEN 10 THEN 26
           END AS cnt
    FROM generate_series(1, 10) AS m
  LOOP
    INSERT INTO tmp_order_plan (order_date, min_items, max_items)
    SELECT make_date(2026, rec.month_num, LEAST(28, 1 + ((i * 27) / rec.cnt))), 2, 4
    FROM generate_series(1, rec.cnt) AS i;
  END LOOP;

  -- D. THÁNG 11/2026 ("Tháng trước" - phủ kín cả 30 ngày để biểu đồ theo ngày mượt mà)
  INSERT INTO tmp_order_plan (order_date, min_items, max_items)
  SELECT make_date(2026, 11, d), 1, 4
  FROM generate_series(1, 30) AS d,
       generate_series(1, CASE WHEN EXTRACT(DOW FROM make_date(2026, 11, d)) IN (0, 6) THEN 2 ELSE 1 END) AS rep;

  -- E. THÁNG 12/2026: Từ 01/12/2026 -> 15/12/2026 ("Tháng này" & "7 ngày qua" - mỗi ngày 3-4 đơn)
  INSERT INTO tmp_order_plan (order_date, min_items, max_items)
  SELECT make_date(2026, 12, d), 1, 4
  FROM generate_series(1, 15) AS d,
       generate_series(1, CASE WHEN d >= 11 THEN 4 ELSE 3 END) AS rep;

  -- F. HÔM QUA (16/12/2026 - 17 đơn trải đều các khung giờ 07:30 -> 21:15, có 1 đơn hủy)
  INSERT INTO tmp_order_plan (order_date, fixed_hour, fixed_min, fixed_status, min_items, max_items)
  VALUES
    ('2026-12-16', 7, 25, 'HOAN_THANH', 1, 2),
    ('2026-12-16', 8, 15, 'HOAN_THANH', 2, 3),
    ('2026-12-16', 9, 10, 'HOAN_THANH', 1, 3),
    ('2026-12-16', 10, 20, 'HOAN_THANH', 2, 3),
    ('2026-12-16', 11, 12, 'HOAN_THANH', 2, 4),
    ('2026-12-16', 11, 48, 'HOAN_THANH', 3, 4),
    ('2026-12-16', 12, 18, 'HOAN_THANH', 2, 4),
    ('2026-12-16', 12, 52, 'HOAN_THANH', 2, 3),
    ('2026-12-16', 13, 15, 'DA_HUY', 2, 3),
    ('2026-12-16', 14, 10, 'HOAN_THANH', 2, 3),
    ('2026-12-16', 15, 22, 'HOAN_THANH', 1, 3),
    ('2026-12-16', 16, 35, 'HOAN_THANH', 2, 3),
    ('2026-12-16', 17, 40, 'HOAN_THANH', 1, 2),
    ('2026-12-16', 18, 18, 'HOAN_THANH', 2, 4),
    ('2026-12-16', 19, 12, 'HOAN_THANH', 2, 4),
    ('2026-12-16', 20, 08, 'HOAN_THANH', 2, 3),
    ('2026-12-16', 21, 14, 'HOAN_THANH', 1, 2);

  -- G. HÔM NAY (17/12/2026 - 13 đơn buổi sáng 07:10 -> 09:18+07, khớp thời điểm hiện tại!)
  INSERT INTO tmp_order_plan (order_date, fixed_hour, fixed_min, fixed_status, min_items, max_items)
  VALUES
    ('2026-12-17', 7, 12, 'HOAN_THANH', 1, 2),
    ('2026-12-17', 7, 28, 'HOAN_THANH', 2, 3),
    ('2026-12-17', 7, 46, 'HOAN_THANH', 2, 3),
    ('2026-12-17', 8, 04, 'HOAN_THANH', 2, 4),
    ('2026-12-17', 8, 17, 'HOAN_THANH', 1, 3),
    ('2026-12-17', 8, 29, 'HOAN_THANH', 3, 4),
    ('2026-12-17', 8, 36, 'DA_HUY', 2, 2),
    ('2026-12-17', 8, 44, 'HOAN_THANH', 2, 3),
    ('2026-12-17', 8, 55, 'HOAN_THANH', 2, 4),
    ('2026-12-17', 9, 03, 'HOAN_THANH', 2, 3),
    ('2026-12-17', 9, 10, 'HOAN_THANH', 3, 4),
    ('2026-12-17', 9, 15, 'SAN_SANG', 2, 3),
    ('2026-12-17', 9, 19, 'DANG_PHA_CHE', 2, 3);

  -- Duyệt theo thứ tự thời gian để cấp mã đơn DH-YYYY-XXX chuẩn xác
  FOR rec IN
    SELECT * FROM tmp_order_plan ORDER BY order_date ASC, COALESCE(fixed_hour, 12) ASC, plan_id ASC
  LOOP
    IF EXTRACT(YEAR FROM rec.order_date) = 2024 THEN
      v_seq_2024 := v_seq_2024 + 1;
      v_seq := v_seq_2024;
    ELSIF EXTRACT(YEAR FROM rec.order_date) = 2025 THEN
      v_seq_2025 := v_seq_2025 + 1;
      v_seq := v_seq_2025;
    ELSE
      v_seq_2026 := v_seq_2026 + 1;
      v_seq := v_seq_2026;
    END IF;

    v_code := format('DH-%s-%s', EXTRACT(YEAR FROM rec.order_date)::INT, lpad(v_seq::TEXT, 3, '0'));

    -- Chọn giờ & phút theo múi giờ Việt Nam (+07:00)
    IF rec.fixed_hour IS NOT NULL THEN
      v_hour := rec.fixed_hour;
      v_min := rec.fixed_min;
    ELSE
      v_hour := v_hours[1 + floor(random() * array_length(v_hours, 1))::INT];
      v_min := floor(random() * 58)::INT;
    END IF;

    v_ts := (
      to_char(rec.order_date, 'YYYY-MM-DD') || ' ' ||
      lpad(v_hour::TEXT, 2, '0') || ':' ||
      lpad(v_min::TEXT, 2, '0') || ':' ||
      lpad(floor(random() * 59)::INT::TEXT, 2, '0') || '+07'
    )::TIMESTAMPTZ;

    -- Trạng thái đơn hàng (~6.5% đơn hủy cho lịch sử, hoặc theo fixed_status)
    IF rec.fixed_status IS NOT NULL THEN
      v_status := rec.fixed_status;
    ELSIF random() < 0.065 THEN
      v_status := 'DA_HUY';
    ELSE
      v_status := 'HOAN_THANH';
    END IF;

    -- Kênh bán hàng & loại phục vụ (58% Tại quầy POS, 42% Online Web/QR/App)
    v_rand := random();
    IF v_rand < 0.34 THEN
      v_channel := 'TAI_QUAY_POS';
      v_service := 'TAI_CHO';
      v_table_id := 1 + floor(random() * 10)::BIGINT;
    ELSIF v_rand < 0.58 THEN
      v_channel := 'TAI_QUAY_POS';
      v_service := 'MANG_VE';
      v_table_id := NULL;
    ELSIF v_rand < 0.74 THEN
      v_channel := 'QUET_QR_BAN';
      v_service := 'TAI_CHO';
      v_table_id := 1 + floor(random() * 10)::BIGINT;
    ELSIF v_rand < 0.90 THEN
      v_channel := 'WEBSITE';
      v_service := 'GIAO_HANG';
      v_table_id := NULL;
    ELSE
      v_channel := 'UNG_DUNG_APP';
      v_service := 'GIAO_HANG';
      v_table_id := NULL;
    END IF;

    -- Chọn khách hàng & thông tin người nhận
    v_cust_idx := 1 + floor(random() * array_length(v_customer_ids, 1))::INT;
    IF v_channel = 'TAI_QUAY_POS' AND random() < 0.35 THEN
      v_cust_id := NULL;
      v_cust_name := 'Khách tại quầy';
      v_cust_phone := NULL;
    ELSE
      v_cust_id := v_customer_ids[v_cust_idx];
      v_cust_name := v_customer_names[v_cust_idx];
      v_cust_phone := v_customer_phones[v_cust_idx];
    END IF;

    IF v_service = 'GIAO_HANG' THEN
      v_addr := v_addresses[1 + floor(random() * array_length(v_addresses, 1))::INT];
      IF v_cust_phone IS NULL THEN
        v_cust_name := v_customer_names[v_cust_idx];
        v_cust_phone := v_customer_phones[v_cust_idx];
      END IF;
    ELSE
      v_addr := NULL;
    END IF;

    -- Thu ngân & ca làm việc
    IF rec.order_date = DATE '2026-12-17' THEN
      v_cashier_id := 5;
      v_shift_id := 2;
    ELSIF random() < 0.5 THEN
      v_cashier_id := 3;
      v_shift_id := 1;
    ELSE
      v_cashier_id := 5;
      v_shift_id := 1;
    END IF;

    -- Tạo dòng don_hang trước với tổng tạm = 0, cập nhật chính xác sau khi cộng chi tiết
    INSERT INTO don_hang (
      ma_hien_thi_don, kenh_dat_hang, ma_ca, ma_thu_ngan, ma_khach_hang, ma_ban,
      loai_phuc_vu, ten_nguoi_nhan, so_dien_thoai_nguoi_nhan, dia_chi_giao_hang,
      tong_tien_hang, so_tien_giam, tong_tien_thanh_toan, trang_thai, ton_kho_da_tru,
      ngay_tao, created_at, updated_at
    ) VALUES (
      v_code, v_channel, v_shift_id, v_cashier_id, v_cust_id, v_table_id,
      v_service, v_cust_name, v_cust_phone, v_addr,
      0, 0, 0, v_status, (v_status <> 'DA_HUY'),
      v_ts, v_ts, v_ts
    ) RETURNING id INTO v_order_id;

    -- Sinh từ min_items đến max_items dòng món nước cho mỗi đơn
    v_items_count := rec.min_items + floor(random() * (rec.max_items - rec.min_items + 1))::INT;
    v_merch_total := 0;

    FOR v_item_idx IN 1..v_items_count LOOP
      -- Ưu tiên món theo mùa hè (Q2, Q3) hoặc cà phê sáng (7h-9h) để phân tích xu hướng thật hơn
      IF EXTRACT(MONTH FROM rec.order_date) IN (4, 5, 6, 7, 8) AND random() < 0.28 THEN
        v_prod_id := v_summer_products[1 + floor(random() * array_length(v_summer_products, 1))::INT];
      ELSIF v_hour <= 9 AND random() < 0.30 THEN
        v_prod_id := v_morning_products[1 + floor(random() * array_length(v_morning_products, 1))::INT];
      ELSE
        v_prod_id := v_base_products[1 + floor(random() * array_length(v_base_products, 1))::INT];
      END IF;

      -- Tỷ lệ chọn size: S (20%), M (52%), L (28%)
      v_rand := random();
      IF v_rand < 0.20 THEN
        v_size := 'S';
      ELSIF v_rand < 0.72 THEN
        v_size := 'M';
      ELSE
        v_size := 'L';
      END IF;

      SELECT id, gia_ban INTO v_variant_id, v_unit_price
      FROM bien_the_san_pham
      WHERE ma_san_pham = v_prod_id AND kich_co = v_size
      LIMIT 1;

      -- Số lượng mỗi dòng (1-3 ly)
      v_rand := random();
      IF v_rand < 0.62 THEN
        v_qty := 1;
      ELSIF v_rand < 0.90 THEN
        v_qty := 2;
      ELSE
        v_qty := 3;
      END IF;

      v_line_unit := v_unit_price;

      INSERT INTO chi_tiet_don_hang (
        ma_don_hang, ma_bien_the, so_luong, don_gia,
        muc_duong, muc_da, ghi_chu_mon, thanh_tien, created_at, updated_at
      ) VALUES (
        v_order_id, v_variant_id, v_qty, v_unit_price,
        CASE WHEN v_prod_id = 11 THEN NULL ELSE v_sugars[1 + floor(random() * 4)::INT] END,
        CASE WHEN v_prod_id = 11 THEN NULL ELSE v_ices[1 + floor(random() * 4)::INT] END,
        NULLIF(v_notes[1 + floor(random() * array_length(v_notes, 1))::INT], ''),
        v_unit_price * v_qty, v_ts, v_ts
      ) RETURNING id INTO v_line_id;

      -- ~45% dòng đồ uống (trừ bánh flan) có thêm topping
      IF v_prod_id <> 11 AND random() < 0.45 THEN
        v_top_id := 1 + floor(random() * 5)::BIGINT;
        SELECT gia_ban INTO v_top_price FROM topping WHERE id = v_top_id;
        v_top_qty := 1;

        INSERT INTO topping_don_hang (
          ma_chi_tiet_don, ma_topping, so_luong, don_gia, created_at, updated_at
        ) VALUES (
          v_line_id, v_top_id, v_top_qty, v_top_price, v_ts, v_ts
        );

        v_line_unit := v_line_unit + (v_top_price * v_top_qty);
      END IF;

      v_line_total := v_line_unit * v_qty;
      UPDATE chi_tiet_don_hang SET thanh_tien = v_line_total WHERE id = v_line_id;
      v_merch_total := v_merch_total + v_line_total;
    END LOOP;

    -- Tính khuyến mãi hóa đơn / voucher thực tế
    v_discount := 0;
    v_voucher_id := NULL;

    IF v_status <> 'DA_HUY' THEN
      IF v_merch_total >= 200000 AND random() < 0.55 THEN
        -- Khuyến mãi hóa đơn Happy Hour 15% tối đa 50,000đ
        v_discount := LEAST(ROUND(v_merch_total * 0.15, 0), 50000);
      END IF;

      IF EXTRACT(YEAR FROM rec.order_date) = 2026 AND random() < 0.22 THEN
        IF v_merch_total >= 100000 AND random() < 0.45 THEN
          v_voucher_id := 1; -- CHAOMUNG20 (20% tối đa 50k)
          v_discount := LEAST(v_merch_total, v_discount + LEAST(ROUND((v_merch_total - v_discount) * 0.20, 0), 50000));
        ELSIF v_merch_total >= 60000 AND random() < 0.75 THEN
          v_voucher_id := 2; -- GIAM20K
          v_discount := LEAST(v_merch_total, v_discount + 20000);
        ELSIF v_service = 'GIAO_HANG' THEN
          v_voucher_id := 3; -- FREESHIP 15K
          v_discount := LEAST(v_merch_total, v_discount + 15000);
        END IF;
      END IF;
    END IF;

    v_payable := GREATEST(v_merch_total - v_discount, 0);

    UPDATE don_hang
    SET ma_voucher = v_voucher_id,
        tong_tien_hang = v_merch_total,
        so_tien_giam = v_discount,
        tong_tien_thanh_toan = v_payable
    WHERE id = v_order_id;

    -- Tạo giao dịch thanh toán tương ứng
    v_rand := random();
    IF v_channel = 'TAI_QUAY_POS' THEN
      IF v_rand < 0.55 THEN
        v_payment_method := 'TIEN_MAT';
      ELSIF v_rand < 0.85 THEN
        v_payment_method := 'CHUYEN_KHOAN_QR';
      ELSE
        v_payment_method := 'MOMO';
      END IF;
    ELSE
      IF v_rand < 0.42 THEN
        v_payment_method := 'CHUYEN_KHOAN_QR';
      ELSIF v_rand < 0.72 THEN
        v_payment_method := 'MOMO';
      ELSIF v_rand < 0.90 THEN
        v_payment_method := 'VNPAY';
      ELSE
        v_payment_method := 'TIEN_MAT';
      END IF;
    END IF;

    v_payment_status := CASE WHEN v_status = 'DA_HUY' THEN 'THAT_BAI' ELSE 'THANH_CONG' END;

    INSERT INTO giao_dich_thanh_toan (
      ma_don_hang, phuong_thuc_thanh_toan, so_tien, noi_dung_vietqr,
      trang_thai, thoi_gian_thanh_toan, created_at, updated_at
    ) VALUES (
      v_order_id,
      v_payment_method,
      v_payable,
      CASE WHEN v_payment_method = 'CHUYEN_KHOAN_QR' THEN 'KOITHE ' || replace(v_code, '-', '') ELSE NULL END,
      v_payment_status,
      CASE WHEN v_payment_status = 'THANH_CONG' THEN v_ts + INTERVAL '1 minute' ELSE NULL END,
      v_ts,
      v_ts + INTERVAL '1 minute'
    );
  END LOOP;

  -- Đồng bộ bảng order_sequence để các đơn tạo mới từ POS / Website tiếp nối mượt mà
  INSERT INTO order_sequence (nam, last_value) VALUES
    (2024, v_seq_2024),
    (2025, v_seq_2025),
    (2026, v_seq_2026)
  ON CONFLICT (nam) DO UPDATE SET last_value = EXCLUDED.last_value;
END $$;

-- 6. Đồng bộ số lượt đã dùng thực tế cho các mã Voucher
UPDATE khuyen_mai_voucher v
SET so_luot_da_dung = COALESCE((
  SELECT COUNT(*)
  FROM don_hang d
  WHERE d.ma_voucher = v.id
    AND d.trang_thai <> 'DA_HUY'
    AND d.deleted_at IS NULL
), 0);

-- 7. Đồng bộ các sequence ID của PostgreSQL
SELECT setval('don_hang_id_seq', (SELECT COALESCE(MAX(id), 1) FROM don_hang));
SELECT setval('chi_tiet_don_hang_id_seq', (SELECT COALESCE(MAX(id), 1) FROM chi_tiet_don_hang));
SELECT setval('topping_don_hang_id_seq', (SELECT COALESCE(MAX(id), 1) FROM topping_don_hang));
SELECT setval('giao_dich_thanh_toan_id_seq', (SELECT COALESCE(MAX(id), 1) FROM giao_dich_thanh_toan));
SELECT setval('phieu_nhap_hang_id_seq', (SELECT COALESCE(MAX(id), 1) FROM phieu_nhap_hang));
SELECT setval('chi_tiet_phieu_nhap_id_seq', (SELECT COALESCE(MAX(id), 1) FROM chi_tiet_phieu_nhap));

COMMIT;
