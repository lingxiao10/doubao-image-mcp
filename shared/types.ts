// 前后端共享类型（两端各自 import，前端不引用后端源码）
export type Lang = 'zh' | 'en';
export type Envelope<T> = { ok: true; data: T } | { ok: false; code: string; msg: string };

export const ASPECTS = ['1:1', '4:3', '3:4', '16:9', '9:16', '3:2', '2:3', '21:9'] as const;
export type Aspect = (typeof ASPECTS)[number];
export const QUALITIES = ['standard', 'hd'] as const;
export type Quality = (typeof QUALITIES)[number];
export type PaidBy = 'free_trial' | 'free_account' | 'balance';

export interface GenerateInput {
  prompt: string;
  aspect_ratio?: Aspect;
  quality?: Quality;
  reference_images?: string[];
}

export interface ImageView {
  id: string;
  url: string;
  page: string;
  prompt: string;
  width: number;
  height: number;
  quality: Quality;
  costFen: number;
  paidBy: PaidBy;
  createdAt: number;
}

export interface GenerateResult extends ImageView {
  freeLeft: number;
  balanceFen: number | null;
}

export interface QuotaView {
  signedIn: boolean;
  freeLeft: number;
  balanceFen: number | null;
}

export interface MeView {
  id: string;
  email: string;
  apiKey: string;
  balanceFen: number;
  freeLeft: number;
  createdAt: number;
}

export type PayChannel = 'wechat_jsapi' | 'paypal';
export type OrderStatus = 'pending' | 'paid' | 'closed';
export type PackId = 'cny10' | 'cny30' | 'cny100' | 'usd2' | 'usd5' | 'usd15';

export interface PackView { id: PackId; channel: PayChannel; price: number; currency: 'CNY' | 'USD'; creditFen: number }

export interface OrderView {
  rid: string;
  status: OrderStatus;
  channel: PayChannel;
  entryUrl?: string;
  qrDataUrl?: string;
  paypalApproveUrl?: string;
}

export interface PublicConfigView {
  priceStandardFen: number;
  priceHdFen: number;
  priceExtraRefFen: number;
  freeTrial: number;
  freeOnSignup: number;
  packs: PackView[];
  wechatPay: boolean;
  paypal: boolean;
  model: string;
}
