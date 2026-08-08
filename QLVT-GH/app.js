const API_URL = "https://api-quan-ly.quangtriet430.workers.dev";
let clientsData = [];

// ================= HÀM CHUNG =================
function initDates() {
  const today = new Date();
  const firstDay = new Date(today.getFullYear(), today.getMonth(), 1)
    .toISOString()
    .split("T")[0];
  const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0)
    .toISOString()
    .split("T")[0];
  document.getElementById("startDate").value = firstDay;
  document.getElementById("endDate").value = lastDay;
}

function setupAutoFill(
  inputElement,
  addressElement,
  nameElement,
  phoneElement,
) {
  inputElement.addEventListener("input", function () {
    const matched = clientsData.find((c) => c.client_name === this.value);
    if (matched) {
      if (addressElement) addressElement.value = matched.address || "";
      if (nameElement) nameElement.value = matched.contact_name || "";
      if (phoneElement) phoneElement.value = matched.contact_phone || "";
    }
  });
}

// Đăng ký Service Worker cho PWA
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js");
  });
}

// ================= CHẠY KHI TẢI TRANG =================
document.addEventListener("DOMContentLoaded", async () => {
  // --- TỰ ĐỘNG LẤY NGÀY HÔM NAY CHO CÁC Ô NHẬP LIỆU ---
  const todayStr = new Date().toISOString().split("T")[0];
  if (document.getElementById("purchaseDate"))
    document.getElementById("purchaseDate").value = todayStr;
  if (document.getElementById("deliveryDate"))
    document.getElementById("deliveryDate").value = todayStr;

  function getCustomDateTime(dateString) {
    const now = new Date();
    const timeString = now.toTimeString().split(" ")[0];
    return `${dateString} ${timeString}`;
  }

  // --- TẢI DANH BẠ DÙNG CHUNG CHO CẢ MUA VẬT TƯ & ĐẶT XE ---
  const dataList = document.getElementById("clientList");
  if (dataList) {
    try {
      const res = await fetch(`${API_URL}/api/clients`);
      clientsData = await res.json();
      clientsData.forEach((client) => {
        const option = document.createElement("option");
        option.value = client.client_name;
        dataList.appendChild(option);
      });
    } catch (err) {
      console.error("Lỗi danh bạ", err);
    }
  }

  // 1. NẾU Ở TRANG MUA VẬT TƯ
  const formPurchase = document.getElementById("formPurchase");
  if (formPurchase) {
    addPurchaseRow(); // Sinh sẵn 1 dòng
    formPurchase.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = e.target.querySelector('button[type="submit"]');
      btn.innerText = "Đang lưu...";

      const supplier = document.getElementById("supplierName").value;
      const note = document.getElementById("purchaseNote").value;
      const category = document.getElementById("purchaseCategory").value;
      const boxes = document.querySelectorAll(".purchase-box");

      try {
        // --- LOGIC MỚI: KIỂM TRA VÀ LƯU NHÀ CUNG CẤP VÀO DANH BẠ ---
        if (!clientsData.find((c) => c.client_name === supplier)) {
          await fetch(`${API_URL}/api/clients`, {
            method: "POST",
            body: JSON.stringify({
              client_name: supplier,
              address: "",
              contact_name: "",
              contact_phone: "",
            }),
          });
          // Cập nhật mảng tạm để không bị lưu trùng nếu nhấn lưu liên tục
          clientsData.push({ client_name: supplier });
        }

        for (let box of boxes) {
          const itemName = box.querySelector(".p-item-name").value;
          const spec = box.querySelector(".p-item-spec").value;
          const unit = box.querySelector(".p-item-unit").value;
          const qty = parseFloat(box.querySelector(".p-item-qty").value);
          const price = parseInt(box.querySelector(".p-item-price").value);
          const total = parseInt(box.querySelector(".p-item-total").value);

          if (itemName && total) {
            await fetch(`${API_URL}/api/purchases`, {
              method: "POST",
              body: JSON.stringify({
                item_name: itemName,
                supplier_name: supplier,
                amount: total,
                note: note,
                category: category,
                specification: spec,
                unit: unit,
                quantity: qty,
                unit_price: price,
                created_at: getCustomDateTime(
                  document.getElementById("purchaseDate").value,
                ),
              }),
            });
          }
        }
        alert("✅ Đã lưu phiếu mua hàng thành công!");
        e.target.reset();
        document.getElementById("purchaseDate").value = todayStr; // Trả lại ngày mặc định
        document.getElementById("purchaseItemsContainer").innerHTML = "";
        addPurchaseRow();
      } catch (err) {
        alert("❌ Lỗi kết nối!");
      }
      btn.innerText = "Lưu Toàn Bộ Phiếu";
    });
  }

  // 2. NẾU Ở TRANG ĐẶT XE
  const formDelivery = document.getElementById("formDelivery");
  if (formDelivery) {
    setupAutoFill(
      document.getElementById("clientName"),
      document.getElementById("toLocation"),
      document.getElementById("contactName"),
      document.getElementById("contactPhone"),
    );
    setupAutoFill(
      document.getElementById("clientName2"),
      document.getElementById("toLocation2"),
      null,
      null,
    );

    formDelivery.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = e.target.querySelector('button[type="submit"]');
      btn.innerText = "Đang lưu...";
      btn.disabled = true;

      const client1 = document.getElementById("clientName").value;
      const toLoc1 = document.getElementById("toLocation").value;
      const client2 = document.getElementById("clientName2").value;
      const toLoc2 = document.getElementById("toLocation2").value;

      const bookingTime = document.getElementById("bookingTime").value;
      const vehicleType = document.getElementById("vehicleType").value;
      const packageCount = document.getElementById("packageCount").value;

      let displayName = client1;
      let hoverAddress = toLoc1;
      if (client2 || toLoc2) {
        displayName = `${client1} ➔ ${client2}`;
        hoverAddress = `Trạm 1: ${toLoc1} \nTrạm 2: ${toLoc2}`;
      }
      let finalToLocation = `${displayName}|||${hoverAddress}`;

      try {
        if (!clientsData.find((c) => c.client_name === client1)) {
          await fetch(`${API_URL}/api/clients`, {
            method: "POST",
            body: JSON.stringify({
              client_name: client1,
              address: toLoc1,
              contact_name: document.getElementById("contactName").value,
              contact_phone: document.getElementById("contactPhone").value,
            }),
          });
        }
        if (client2 && !clientsData.find((c) => c.client_name === client2)) {
          await fetch(`${API_URL}/api/clients`, {
            method: "POST",
            body: JSON.stringify({
              client_name: client2,
              address: toLoc2,
              contact_name: "",
              contact_phone: "",
            }),
          });
        }
        await fetch(`${API_URL}/api/deliveries`, {
          method: "POST",
          body: JSON.stringify({
            courier: document.getElementById("courier").value,
            from_location: document.getElementById("fromLocation").value,
            to_location: finalToLocation,
            amount: parseInt(document.getElementById("deliveryAmount").value),
            booking_time: bookingTime,
            vehicle_type: vehicleType,
            package_count: packageCount,
            created_at: getCustomDateTime(
              document.getElementById("deliveryDate").value,
            ),
          }),
        });
        alert("✅ Đã lưu chuyến xe!");
        e.target.reset();
        window.location.reload();
      } catch (error) {
        alert("❌ Lỗi mạng!");
      } finally {
        btn.innerText = "Lưu Chuyến Đặt Xe";
        btn.disabled = false;
      }
    });
  }

  // 3. NẾU Ở TRANG BÁO CÁO
  if (document.getElementById("startDate")) {
    initDates();
    toggleCourierFilter();
    loadReportData();
  }
});

// ================= HÀM HỖ TRỢ TRONG HTML =================
// Hàm dùng trong Mua Vật Tư
function addPurchaseRow() {
  const container = document.getElementById("purchaseItemsContainer");
  const row = document.createElement("div");
  row.className = "purchase-box";
  row.innerHTML = `
      <button type="button" class="remove-btn-abs" onclick="this.parentElement.remove()" title="Xoá dòng">X</button>
      <div class="purchase-grid-row-1">
          <div><label>Tên vật tư</label><input type="text" class="p-item-name" required></div>
          <div><label>Quy cách</label><input type="text" class="p-item-spec"></div>
      </div>
      <div class="purchase-grid-row-2">
          <div>
              <label>ĐVT</label>
              <select class="p-item-unit" required style="margin-bottom: 0;">
                  <option value="Cái">Pcs</option>
                  <option value="Bộ">Bộ</option>
                  <option value="Mét">Mét</option>
                  <option value="Cuộn">Cuộn</option>
                  <option value="Kg">Kg</option>
                  <option value="Thùng">Thùng</option>
                  <option value="Hộp">Hộp</option>
                  <option value="Tấm">Tấm</option>
              </select>
          </div>
          <div><label>Số lượng</label><input type="number" class="p-item-qty" step="0.1" value="1" required oninput="calcTotal(this)"></div>
          <div><label>Đơn giá</label><input type="number" class="p-item-price" required oninput="calcTotal(this)"></div>
          <div><label>Thành tiền</label><input type="number" class="p-item-total" readonly style="background:#e5e7eb; font-weight:bold;"></div>
      </div>
  `;
  container.appendChild(row);
}

function calcTotal(element) {
  const box = element.closest(".purchase-box");
  const qty = parseFloat(box.querySelector(".p-item-qty").value) || 0;
  const price = parseFloat(box.querySelector(".p-item-price").value) || 0;
  box.querySelector(".p-item-total").value = qty * price;
}

// Hàm dùng trong Báo Cáo
function toggleCourierFilter() {
  const type = document.getElementById("reportType").value;
  document.getElementById("courierFilterContainer").style.display =
    type === "deliveries" ? "block" : "none";
  document.getElementById("categoryFilterContainer").style.display =
    type === "purchases" ? "block" : "none";
}

async function markAsReturned(id) {
  if (
    confirm(
      "Xác nhận hàng này không sử dụng được và ĐÃ TRẢ lại? (Tiền sẽ bị trừ khỏi tổng)",
    )
  ) {
    try {
      await fetch(`${API_URL}/api/purchases/return`, {
        method: "POST",
        body: JSON.stringify({ id: id }),
      });
      loadReportData();
    } catch (e) {
      alert("Lỗi khi cập nhật!");
    }
  }
}

async function loadReportData() {
  const startDate = document.getElementById("startDate").value;
  const endDate = document.getElementById("endDate").value;
  const type = document.getElementById("reportType").value;
  const courier = document.getElementById("filterCourier").value;
  const category = document.getElementById("filterCategory").value; // Biến lọc phân loại

  const table = document.getElementById("dataTable");
  document.getElementById("reportTitle").innerText =
    type === "deliveries" ? "BẢNG KÊ VẬN CHUYỂN" : "BẢNG KÊ VẬT TƯ";
  table.innerHTML =
    '<tr><td style="text-align:center; padding: 15px;">Đang tải...</td></tr>';

  let url = `${API_URL}/api/dashboard-${type}?start=${startDate}&end=${endDate}`;
  if (type === "deliveries") url += `&courier=${courier}`;
  if (type === "purchases") url += `&category=${category}`;

  try {
    const res = await fetch(url);
    const data = await res.json();
    const rawData = data.raw_data;

    const alertBox = document.getElementById("alertBox");
    if (alertBox) {
      if (
        type === "deliveries" &&
        data.over_budget_couriers &&
        data.over_budget_couriers.length > 0
      ) {
        alertBox.innerHTML = `⚠️ Quota 4 triệu: Hãng <b>${data.over_budget_couriers.join(", ")}</b> đã chạm đỉnh!`;
        alertBox.classList.add("show");
      } else {
        alertBox.classList.remove("show");
      }
    }

    if (!rawData || rawData.length === 0) {
      table.innerHTML =
        '<tr><td style="text-align:center; padding: 15px;">Trống</td></tr>';
      return;
    }

    let thead = "";
    let tbody = "";
    let totalSum = 0;
    let colSpanCount = 4;

    if (type === "deliveries") {
      colSpanCount = 5;
      thead = `<tr><th>Ngày & Giờ</th><th>Hãng (Loại)</th><th style="text-align: center;">Số Kiện</th><th>Điểm Lấy Hàng</th><th>Điểm Giao</th><th class="amount-col">Cước Phí</th></tr>`;
      rawData.forEach((row) => {
        const dateStr = new Date(row.created_at).toLocaleDateString("vi-VN");
        const displayTime = row.booking_time
          ? `<br><small style="color:var(--gray-text)">${row.booking_time}</small>`
          : "";
        let displayTo = row.to_location;
        let hoverTo = row.to_location;
        if (row.to_location && row.to_location.includes("|||")) {
          const parts = row.to_location.split("|||");
          displayTo = parts[0];
          hoverTo = parts[1];
        }
        tbody += `<tr><td>${dateStr} ${displayTime}</td><td><b>${row.courier}</b><br><small>${row.vehicle_type || "-"}</small></td><td style="text-align: center;">${row.package_count || "-"}</td><td style="white-space: normal; min-width: 150px;">${row.from_location}</td><td style="white-space: normal; min-width: 200px;" title="${hoverTo}"><span style="border-bottom: 1px dotted #888; cursor: help; font-weight: 500; color: var(--navy);">${displayTo}</span></td><td class="amount-col">${row.amount.toLocaleString("vi-VN")}</td></tr>`;
        totalSum += row.amount;
      });
    } else {
      colSpanCount = 8;
      thead = `<tr><th>Ngày</th><th>Phân loại</th><th>Tên VT & Quy cách</th><th>Nhà CC (Ghi chú)</th><th>ĐVT</th><th>SL</th><th>Đơn giá</th><th class="amount-col">Thành Tiền</th><th>Hành động</th></tr>`;
      rawData.forEach((row) => {
        const dateStr = new Date(row.created_at).toLocaleDateString("vi-VN");
        const isReturned = row.is_returned === 1;
        const rowClass = isReturned ? "returned-row" : "";
        const badgeClass =
          row.category === "Xưởng" ? "badge-xuong" : "badge-vp";
        const returnBadge = isReturned
          ? `<br><span class="badge badge-return" style="margin-top:5px;">ĐÃ TRẢ HÀNG</span>`
          : "";

        tbody += `<tr class="${rowClass}"><td>${dateStr}</td><td><span class="badge ${badgeClass}">${row.category || "Xưởng"}</span></td><td style="white-space: normal;"><b>${row.item_name}</b><br><small>${row.specification || ""}</small>${returnBadge}</td><td>${row.supplier_name}<br><small>${row.note || ""}</small></td><td>${row.unit || ""}</td><td>${row.quantity || 1}</td><td>${(row.unit_price || 0).toLocaleString("vi-VN")}</td><td class="amount-col">${row.amount.toLocaleString("vi-VN")}</td><td>${!isReturned ? `<button class="btn-small" onclick="markAsReturned(${row.id})">Báo Trả</button>` : `<span style="font-size:12px; font-weight:bold;">Đã hủy</span>`}</td></tr>`;
        if (!isReturned) totalSum += row.amount;
      });
    }
    tbody += `<tr style="background-color: #E5E7EB;"><td colspan="${colSpanCount}" style="text-align: right; font-weight: bold; color: var(--navy); font-size:1.1rem;">TỔNG CỘNG HỢP LỆ:</td><td class="amount-col" style="font-size: 1.2rem; color: var(--burgundy);">${totalSum.toLocaleString("vi-VN")}</td>${type === "purchases" ? "<td></td>" : ""}</tr>`;
    table.innerHTML = thead + tbody;
  } catch (err) {
    console.error("Lỗi rồi ông ơi:", err);
    table.innerHTML =
      '<tr><td style="text-align:center; color:red; padding: 15px;">Lỗi xử lý dữ liệu: Hãy bấm F12 xem tab Console báo gì!</td></tr>';
  }
}

function exportToExcel() {
  let table = document.getElementById("dataTable");
  let rows = table.querySelectorAll("tr");
  if (rows.length <= 1) {
    alert("Không có dữ liệu!");
    return;
  }
  let csvArray = [];
  for (let i = 0; i < rows.length; i++) {
    let rowArray = [];
    let cols = rows[i].querySelectorAll("td, th");
    for (let j = 0; j < cols.length; j++) {
      if (j === cols.length - 1 && i !== 0 && cols[j].querySelector("button"))
        continue;
      let data = cols[j].innerText
        .replace(/(\r\n|\n|\r)/gm, " ")
        .replace(/"/g, '""');
      rowArray.push(`"${data}"`);
    }
    csvArray.push(rowArray.join(","));
  }
  let link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob(["\uFEFF" + csvArray.join("\n")], {
      type: "text/csv;charset=utf-8;",
    }),
  );
  link.download = `Bang_Ke_Chi_Tiet_${new Date().toISOString().slice(0, 10)}.csv`;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
