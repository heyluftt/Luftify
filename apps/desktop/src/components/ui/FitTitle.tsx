import { useRef } from "react";
import { useTitleFit } from "./useTitleFit";

interface FitTitleProps {
  as?: "h1" | "strong";
  name: string;
  /** from here on the smaller size */
  longFrom?: number;
}

export function FitTitle({ as: Tag = "h1", name, longFrom = Infinity }: FitTitleProps) {
  const ref = useRef<HTMLHeadingElement>(null);
  useTitleFit(ref, name, true);
  return <Tag ref={ref} title={name} data-long={name.length > longFrom || undefined}>{name}</Tag>;
}
