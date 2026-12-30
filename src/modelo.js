// Variante que muestra la página: 1996 (por defecto, sin cambios) o 1992 no catalítico (?modelo=1992).
// Se decide al cargar; cambiar de modelo recarga la página. En Node (build.mjs) no hay location y vale 1996.
export const ES92 = typeof location !== 'undefined' && new URLSearchParams(location.search).get('modelo') === '1992';
export const ANIO = ES92 ? 1992 : 1996;
