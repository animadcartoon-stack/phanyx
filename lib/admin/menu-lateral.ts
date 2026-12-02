export const MENU_ADMIN_MIN = 200;
export const MENU_ADMIN_MAX = 360;
export const MENU_ADMIN_PADRAO = 288;
export const MENU_ADMIN_COMPACTO = 68;

export function limitarLarguraMenuAdmin(valor: number): number {
  return Number.isFinite(valor) ? Math.round(Math.min(MENU_ADMIN_MAX, Math.max(MENU_ADMIN_MIN, valor))) : MENU_ADMIN_PADRAO;
}

export function lerPreferenciasMenuAdmin(valor: string | null): { largura: number; recolhido: boolean } {
  try {
    const salvo = valor ? JSON.parse(valor) : null;
    if (salvo && typeof salvo.largura === "number" && Number.isFinite(salvo.largura) && typeof salvo.recolhido === "boolean") {
      return { largura: limitarLarguraMenuAdmin(salvo.largura), recolhido: salvo.recolhido };
    }
  } catch { /* Preferências corrompidas não impedem o acesso. */ }
  return { largura: MENU_ADMIN_PADRAO, recolhido: false };
}
