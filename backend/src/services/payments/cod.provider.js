'use strict';

// Cash on delivery: nothing is captured online. The order stays unpaid until
// the courier collects the money and an admin marks the payment as paid.
module.exports = {
  method: 'cod',
  label: 'Cash on delivery',
  enabled: true,
  /**
   * @returns {{paymentStatus: string, status: string, instructions: string}}
   */
  async initiate(order) {
    return {
      paymentStatus: 'pending',
      status: 'pending',
      instructions: 'Pay the courier in cash when your order arrives.',
      reference: `COD-${order.orderNumber}`,
    };
  },

  // Called by an admin when the courier confirms collection.
  async settle() {
    return { paymentStatus: 'paid' };
  },
};
