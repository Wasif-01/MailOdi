import Image from "next/image";

type MailodiLogoProps = {
  priority?: boolean;
};

export function MailodiLogo({ priority = false }: MailodiLogoProps) {
  return (
    <Image
      src="/mailodi-logo.png"
      alt="MailOdi"
      width={180}
      height={64}
      priority={priority}
      sizes="(max-width: 768px) 140px, 180px"
      style={{ height: "auto", maxWidth: "100%" }}
    />
  );
}
