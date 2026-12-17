import Image from "next/image";

export function WorkspaceMark({ className }: { className: string }) {
  return (
    <Image
      alt=""
      className={className}
      height={36}
      loading="eager"
      src="/favicon.svg"
      unoptimized
      width={36}
    />
  );
}
