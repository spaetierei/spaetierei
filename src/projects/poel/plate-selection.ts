export const plateKey = 'poel.plates';
let temporary: URLSearchParams | undefined;

export function selection() {
  try {
    return temporary ?? new URLSearchParams(localStorage.getItem(plateKey) ?? '');
  } catch {
    return new URLSearchParams();
  }
}

export function storeSelection(state: URLSearchParams) {
  try {
    localStorage.setItem(plateKey, state.toString());
    temporary = undefined;
    return true;
  } catch {
    temporary = state;
    return false;
  }
}
