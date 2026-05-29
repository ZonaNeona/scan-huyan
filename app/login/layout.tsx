import { Suspense } from "react";

export default function LoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-dvh items-center justify-center text-[var(--muted)]">
          Загрузка…
        </main>
      }
    >
      {children}
    </Suspense>
  );
}
