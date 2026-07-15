import { MD3LightTheme, MD3DarkTheme } from "react-native-paper";
import type { MD3Theme } from "react-native-paper";

// SiteCap brand palette — maroon, with a warm gold accent for highlights.
export const brand = {
  maroon: "#6E1423",
  maroonDark: "#4A0E18",
  maroonLight: "#8C2235",
  gold: "#C9954F",
  cream: "#FAF4EB",
  danger: "#DC2626",
  success: "#15803D",
  info: "#0369A1",
};

export const SiteCapLightTheme: MD3Theme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: brand.maroon,
    onPrimary: "#FFFFFF",
    primaryContainer: "#FFDAD9",
    onPrimaryContainer: "#40000A",
    secondary: brand.gold,
    onSecondary: "#3A2900",
    secondaryContainer: "#F5E1BE",
    onSecondaryContainer: "#2A1D00",
    tertiary: "#725A36",
    background: "#FFFBFF",
    surface: "#FFFBFF",
    surfaceVariant: "#F4DEDD",
    error: brand.danger,
  },
};

export const SiteCapDarkTheme: MD3Theme = {
  ...MD3DarkTheme,
  colors: {
    ...MD3DarkTheme.colors,
    primary: "#FFB3AC",
    onPrimary: "#680019",
    primaryContainer: "#8C2235",
    onPrimaryContainer: "#FFDAD9",
    secondary: "#E9C08A",
    onSecondary: "#3F2E00",
    secondaryContainer: brand.maroonDark,
    onSecondaryContainer: "#F5E1BE",
    tertiary: "#E0C098",
    background: "#1A1113",
    surface: "#1A1113",
    surfaceVariant: "#534342",
    error: "#FFB4AB",
  },
};
