
/**
 * LagosBetMax Payment Provider Contract
 *
 * Example interface for payment providers.
 * This file does not process real payments.
 */

class PaymentProvider {
  async collectPayment({
    orderId,
    phone,
    amountTzs,
    callbackUrl
  }) {
    throw new Error("collectPayment() must be implemented");
  }

  async checkPaymentStatus(orderId) {
    throw new Error("checkPaymentStatus() must be implemented");
  }

  async sendPayout({
    orderId,
    recipientName,
    phone,
    amountTzs
  }) {
    throw new Error("sendPayout() must be implemented");
  }
}

module.exports = PaymentProvider;
