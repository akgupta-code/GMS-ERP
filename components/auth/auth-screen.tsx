import { Layers3 } from "lucide-react";
import Image from "next/image";
import { LoginFlow } from "@/components/auth/login-flow";
import { ThemeToggle } from "@/components/theme-toggle";

function Brand() {
  return (
    <div className="flex items-center gap-3 font-heading font-semibold text-[19px] text-foreground tracking-[-0.04em]">
      <span
        aria-hidden="true"
        className="grid size-9 place-items-center bg-foreground text-background dark:bg-[#e4e4e7] dark:text-[#18181b]"
      >
        <Layers3 className="size-[21px] stroke-[1.5]" />
      </span>
      <span>
        Granite
        <span className="ml-1.5 font-normal text-muted-foreground text-xs tracking-[0.02em]">
          ERP
        </span>
      </span>
    </div>
  );
}

interface AuthScreenProps {
  startAtMfa?: boolean;
}

export function AuthScreen({ startAtMfa = false }: AuthScreenProps) {
  return (
    <main
      className="grid min-h-svh grid-cols-1 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]"
      data-auth-screen
    >
      <aside
        aria-label="About Granite ERP"
        className="hidden flex-col overflow-hidden bg-muted px-12 pt-11 pb-[30px] text-foreground lg:flex dark:border-white/[0.06] dark:border-r dark:bg-[radial-gradient(ellipse_at_52%_40%,rgb(212_212_216_/_4%),transparent_37%),linear-gradient(145deg,#1a1a1d_0%,#18181b_52%,#151518_100%)] dark:text-[#e4e4e7]"
      >
        <Brand />
        <div className="relative isolate mx-[-32px] flex min-h-[280px] flex-1 flex-col items-center justify-center before:absolute before:inset-[13%_10%_24%] before:-z-10 before:bg-[radial-gradient(ellipse,rgb(212_212_216_/_8%),transparent_68%)] before:content-['']">
          <Image
            alt=""
            className="h-auto max-h-[49svh] w-full max-w-[570px] object-contain"
            height={600}
            loading="eager"
            src="/granite-slabs.svg"
            unoptimized
            width={640}
          />
          <div className="-mt-2.5 flex items-center gap-2.5 text-muted-foreground text-xs tracking-[0.02em] dark:text-[#a1a1aa]">
            <span className="h-px w-[22px] bg-muted-foreground opacity-50 dark:bg-[#a1a1aa]" />
            <span>Natural materials. Connected operations.</span>
          </div>
        </div>
        <div className="mt-[42px] flex flex-col gap-[18px]">
          <p className="font-medium text-muted-foreground text-xs leading-4 tracking-[0.15em] dark:text-[#a1a1aa]">
            FROM BLOCK TO BUSINESS
          </p>
          <h2 className="font-[450] font-heading text-[clamp(30px,2.8vw,42px)] leading-[1.15] tracking-[-0.045em]">
            A solid foundation
            <br />
            for your everyday.
          </h2>
          <p className="text-[13px] text-muted-foreground leading-[22px] dark:text-[#a1a1aa]">
            Inventory, production, and people.
            <br />
            One workspace, built for your stone business.
          </p>
        </div>
        <p className="mt-[54px] text-muted-foreground text-xs leading-4 dark:text-[#a1a1aa]">
          Purpose-built for the natural stone industry.
        </p>
      </aside>

      <section
        aria-label="Workspace sign in"
        className="flex min-w-0 flex-col bg-background px-6 py-7 sm:px-12 sm:pt-10 sm:pb-7 lg:px-[clamp(48px,6vw,104px)]"
      >
        <header className="mx-auto flex w-full max-w-[400px] items-center justify-between gap-4 lg:mx-0 lg:max-w-none">
          <div className="lg:hidden">
            <Brand />
          </div>
          <div className="ml-auto shrink-0">
            <ThemeToggle />
          </div>
        </header>
        <div className="flex flex-1 items-center justify-center py-16 pb-12 sm:py-20 lg:pb-16">
          <LoginFlow startAtMfa={startAtMfa} />
        </div>
      </section>
    </main>
  );
}
