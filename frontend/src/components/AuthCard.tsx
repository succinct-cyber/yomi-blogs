import { LogoMark } from "./Logo";

export function AuthCard({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <section className="w-full max-w-[428px] rounded-[22px] border border-line bg-white p-8 shadow-sm">
      <div className="flex justify-center">
        <LogoMark size={46} />
      </div>
      <h1 className="mt-3 text-center text-[1.7rem]">{title}</h1>
      <p className="mx-auto mt-2 max-w-[28ch] text-center text-sm leading-relaxed text-muted">{subtitle}</p>
      <div className="mt-7">{children}</div>
    </section>
  );
}
