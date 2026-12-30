export const plans = Object.freeze([
    Object.freeze({ id: "free", name: "Free", credits: 100, price: 0, currency: "INR", validityDays: 30 }),
    Object.freeze({ id: "standard", name: "Standard", credits: 500, price: 100, currency: "INR", validityDays: 30 }),
    Object.freeze({ id: "premium", name: "Premium", credits: 1000, price: 200, currency: "INR", validityDays: 30 }),
]);

export const getPlanById = (id) => plans.find((plan) => plan.id === id);
