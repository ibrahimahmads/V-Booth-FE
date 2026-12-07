import type { OrderState, OrderStatus } from "@/types/payment.types";

const ORDER_STATE = 'vbooth_active_checkout';

const key = (slug: string) => `greeting_id:${slug}`;

export const getStoredGreetingId = (slug: string) => localStorage.getItem(key(slug));
export const setStoredGreetingId = (slug: string, id: string) => localStorage.setItem(key(slug), id);
export const removeStoredGreetingId = (slug: string) => localStorage.removeItem(key(slug));

export const setOrderState = (orderState:OrderState):void=>{
  sessionStorage.setItem(ORDER_STATE,JSON.stringify(orderState));
}

export const getOrderState = ():OrderState|null=>{
  const saved = sessionStorage.getItem(ORDER_STATE);
  if(saved == null) return null;
  try {
    return JSON.parse(saved) as OrderState;
  } catch {
    sessionStorage.removeItem(ORDER_STATE);
    return null;
  }
}

export const updateOrderStatus = (status: OrderStatus): void => {
  const current = getOrderState();
  if (!current) return;
  setOrderState({ ...current, order: { ...current.order, orderStatus: status } });
};

export const removeOrderState = (): void => {
  sessionStorage.removeItem(ORDER_STATE);
};