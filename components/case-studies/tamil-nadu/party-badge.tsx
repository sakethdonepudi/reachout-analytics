import { partyBrand, partyDisplayName, partyNeedsWhiteInk } from "@/lib/tamil-nadu/party-brand";
import { cn } from "@/lib/utils";

const SIZES = [16, 20, 24, 28] as const;
export type PartyBadgeSize = (typeof SIZES)[number];

/**
 * A round white badge with a thin party-coloured ring. Line-art symbols are
 * tinted with a CSS mask so every party reads as one icon set.
 */
export function PartyBadge({
  party,
  size = 20,
  className,
  title,
}: {
  party: string;
  size?: PartyBadgeSize | number;
  className?: string;
  title?: string;
}) {
  const brand = partyBrand(party);
  const px = Math.max(12, size);
  const inner = Math.max(1, Math.round(px * (brand.mask ? 0.9 : 0.88)));
  const monogram = brand.monogram;
  const dot = party === "Others";
  const nda = party === "NDA";
  const ink = monogram && !dot ? (partyNeedsWhiteInk(party) ? "#ffffff" : "#0B0B0C") : undefined;
  return (
    <span
      className={cn(
        "relative inline-grid shrink-0 place-items-center rounded-full border align-middle",
        brand.plus ? "overflow-visible" : "overflow-hidden",
        className,
      )}
      style={{
        width: px,
        height: px,
        borderColor: brand.border ?? brand.color,
        background: dot ? brand.color : nda || monogram ? (nda ? "var(--party-badge-surface)" : brand.color) : "var(--party-badge-surface)",
        color: ink,
      }}
      data-party-badge="true"
      data-nda-stack={nda ? "true" : undefined}
      role="img"
      aria-label={`${partyDisplayName(party)} symbol`}
      title={title ?? partyDisplayName(party)}
    >
      {nda ? (
        <span aria-hidden className="flex items-center justify-center" style={{ width: inner * 1.04, height: inner }}>
          {["/parties/tdp.png", "/parties/jsp.svg", "/parties/bjp.png"].map((src, index) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={src}
              src={src}
              alt=""
              width={Math.round(inner * 0.48)}
              height={Math.round(inner * 0.48)}
              loading="lazy"
              decoding="async"
              draggable={false}
              className="rounded-full bg-white object-contain ring-1 ring-black/10"
              style={{
                width: inner * 0.48,
                height: inner * 0.48,
                zIndex: index + 1,
                marginLeft: index === 0 ? 0 : -inner * 0.18,
              }}
            />
          ))}
        </span>
      ) : dot ? (
        <span aria-hidden className="flex items-center" style={{ gap: Math.max(1, Math.round(px * 0.06)) }}>
          {[0, 1, 2].map((index) => <span key={index} className="block rounded-full bg-white" style={{ width: Math.max(3, Math.round(px * 0.13)), height: Math.max(3, Math.round(px * 0.13)) }} />)}
        </span>
      ) : brand.logo && brand.mask ? (
        <span
          aria-hidden
          className="block"
          style={{
            width: inner,
            height: inner,
            backgroundColor: brand.color,
            maskImage: `url(${brand.logo})`,
            maskRepeat: "no-repeat",
            maskPosition: "center",
            maskSize: "contain",
            WebkitMaskImage: `url(${brand.logo})`,
            WebkitMaskRepeat: "no-repeat",
            WebkitMaskPosition: "center",
            WebkitMaskSize: "contain",
          }}
        />
      ) : brand.logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={brand.logo}
          alt=""
          width={inner}
          height={inner}
          loading="lazy"
          decoding="async"
          draggable={false}
          className="object-contain"
          style={{ width: inner, height: inner }}
        />
      ) : dot ? (
        <span aria-hidden className="block rounded-full" style={{ width: Math.max(5, Math.round(px * 0.42)), height: Math.max(5, Math.round(px * 0.42)), background: brand.color }} />
      ) : (
        <span aria-hidden className="grid h-full w-full place-items-center font-bold leading-none" style={{ fontSize: Math.max(6, Math.round(px * (monogram && monogram.length > 3 ? 0.24 : 0.32))) }}>
          {monogram ?? party.slice(0, 3).toUpperCase()}
        </span>
      )}
      {brand.plus ? (
        <span aria-hidden className="absolute -bottom-0.5 -right-0.5 grid size-3.5 place-items-center rounded-full border border-white bg-[color:var(--theme-text)] text-[8px] font-bold leading-none text-[color:var(--theme-surface)]">+{brand.plus}</span>
      ) : null}
    </span>
  );
}

export default PartyBadge;
