declare const __ANTISLOP_API_BASE_URL__: string;
declare const __COMMUNITY__: boolean;
export const COMMUNITY = __COMMUNITY__;
export const BLOCKLIST_URL = __COMMUNITY__ ? `${__ANTISLOP_API_BASE_URL__}/v1/blocklist` : "";
export const SYNC_ALARM = "antislop-blocklist-sync";
export const SYNC_PERIOD_MINUTES = 60;
export const CACHE_KEY = "blocklistCache";
