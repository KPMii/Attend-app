import { Image, type ImageProps } from "react-native";
import { useIconTint } from "../lib/theme";

export default function ThemedIcon({ style, ...rest }: ImageProps) {
  const tint = useIconTint();

  return <Image {...rest} style={tint ? [tint, style] : style} />;
}
