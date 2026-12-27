interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  subtitle: string;
}

export function PageHeader({ eyebrow, title, subtitle }: PageHeaderProps) {
  return (
    <section className="bg-[#0B1D3A] text-white py-14 sm:py-16 border-b border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {eyebrow && (
          <p className="text-xs font-medium text-[#D9B45B] mb-3 tracking-wide">{eyebrow}</p>
        )}
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white max-w-3xl leading-tight">
          {title}
        </h1>
        <p className="mt-4 text-base text-white/80 max-w-2xl leading-relaxed">{subtitle}</p>
      </div>
    </section>
  );
}
