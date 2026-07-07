import Image from "next/image";

type AvatarImageProps = {
  alt?: string;
  size?: number;
  src: string;
};

export function AvatarImage({ alt = "", size = 40, src }: AvatarImageProps) {
  return (
    <Image
      src={src}
      alt={alt}
      width={size}
      height={size}
      unoptimized
      style={{ height: size, objectFit: "cover", width: size }}
    />
  );
}