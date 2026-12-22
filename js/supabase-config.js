window.FixFlow = window.FixFlow || {};

const SUPABASE_URL = "https://gfyftihbxuhrkrhhstxd.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_-mMiPQfslxe_Z-_zQrC2bg_6Dbo-jxL";

window.FixFlow.supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
