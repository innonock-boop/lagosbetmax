
const BASE = (
  process.env.ANYPAY_BASE_URL ||
  "https://anypaytanzania.com/api/payments"
).replace(/\/+$/, "");

function headers() {
  const token = process.env.ANYPAY_ACCESS_TOKEN;
  const key = process.env.ANYPAY_API_KEY;

  if (!token || !key) {
    throw new Error("AnyPay credentials are not configured");
  }

  return {
    Authorization: `Bearer ${token}`,
    "API-Key": key,
    "Content-Type": "application/json"
  };
}

async function request(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        ...headers(),
        ...(options.headers || {})
      },
      signal: controller.signal
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data.message || `AnyPay request failed (${response.status})`
      );
    }

    return data;
  } finally {
    clearTimeout(timer);
  }
}

function normalizeTzPhone(input) {
  const digits = String(input || "").replace(/\D/g, "");

  if (/^0[67]\d{8}$/.test(digits)) {
    return "255" + digits.slice(1);
  }

  if (/^255[67]\d{8}$/.test(digits)) {
    return digits;
  }

  throw new Error(
    "Tumia namba ya Tanzania inayoanza 06, 07 au 255"
  );
}

module.exports = {
  normalizeTzPhone,

  async walletPull({ orderId, phone, amountTzs }) {
    return request(`${BASE}/wallet/pull/`, {
      method: "POST",
      body: JSON.stringify({
        order_id: orderId,
        phone: normalizeTzPhone(phone),
        amount: amountTzs
      })
    });
  },

  async checkOrder(orderId) {
    return request(
      `${BASE}/check-order-status/?order_id=${encodeURIComponent(orderId)}`,
      { method: "GET" }
    );
  },

  async payout({
    orderId,
    recipientNames,
    phone,
    amountTzs,
    serviceCode,
    callbackUrl
  }) {
    return request(`${BASE}/wallet/payout/`, {
      method: "POST",
      body: JSON.stringify({
        order_id: orderId,
        recipientNames,
        amount: amountTzs,
        serviceCode,
        phone: normalizeTzPhone(phone),
        callbackUrl
      })
    });
  }
};
