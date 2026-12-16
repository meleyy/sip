/** A water drop, shared by the logo, the island and the progress rows. */
export const DROP = "M12 1.6C12 1.6 3.6 10.6 3.6 15.6a8.4 8.4 0 0 0 16.8 0C20.4 10.6 12 1.6 12 1.6Z";

/** "sip" wordmark: the dot of the i is a water drop. */
export function Logo() {
  return (
    <span className="logo" aria-label="Sip">
      s
      <span className="logo-i">
        ı
        <svg viewBox="0 0 24 26" aria-hidden="true">
          <path d={DROP} />
        </svg>
      </span>
      p
    </span>
  );
}

export function AppleIcon() {
  return (
    <svg width="16" height="18" viewBox="0 0 814 1000" aria-hidden="true">
      <path
        fill="currentColor"
        d="M788 341c-6 4-108 62-108 190 0 149 131 202 135 203-1 3-21 72-69 142-43 62-88 123-156 123s-86-39-164-39c-77 0-104 41-166 41s-106-57-156-127C46 792 0 666 0 546c0-193 125-295 249-295 66 0 121 43 162 43 39 0 101-46 176-46 29 0 131 3 201 93zM554 159c31-37 53-88 53-139 0-7-1-14-2-20-51 2-111 34-147 76-28 32-55 83-55 135 0 8 1 15 2 18 3 1 9 2 14 2 46 0 103-31 135-72z"
      />
    </svg>
  );
}

export function WindowsIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path fill="currentColor" d="M0 2.2 6.5 1.3v6.3H0zm7.3-1L16 0v7.6H7.3zM0 8.4h6.5v6.3L0 13.8zm7.3 0H16V16l-8.7-1.2z" />
    </svg>
  );
}
