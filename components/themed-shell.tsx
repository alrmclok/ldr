import type { Theme } from "@/lib/styles/overrides";

// Wrap a public booth page: colours, pattern, optional background image.
export function ThemedShell({ theme, children }: { theme: Theme; children: React.ReactNode }) {
  return (
    <div className="themed min-h-dvh" style={theme.vars}>
      {theme.bgUrl && (
        <div
          aria-hidden
          className="themed-bg"
          style={{
            backgroundImage: theme.overlay
              ? `linear-gradient(${theme.overlay}, ${theme.overlay}), url("${theme.bgUrl}")`
              : `url("${theme.bgUrl}")`,
          }}
        />
      )}
      {children}
    </div>
  );
}
