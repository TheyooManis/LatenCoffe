import { Wordmark } from "@/components/layout/brand";
import { LoginForm } from "@/features/auth/components/login-form";

export default function LoginPage() {
  return (
    <div className="grid min-h-dvh w-full grid-rows-[auto_1fr] lg:grid-cols-[1.1fr_1fr] lg:grid-rows-1">
      <div className="bg-laten-green px-6 py-8 text-laten-cream sm:px-12 lg:py-12">
        <Wordmark className="text-7xl whitespace-nowrap sm:text-8xl lg:text-9xl xl:text-[11rem]" />
      </div>

      <div className="flex items-start justify-center px-6 py-10 sm:px-12 lg:items-center">
        <div className="w-full max-w-sm">
          <h1 className="font-display text-4xl">Masuk</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Untuk kasir dan owner. Pelanggan cukup scan QR di meja.
          </p>
          <LoginForm />
        </div>
      </div>
    </div>
  );
}
