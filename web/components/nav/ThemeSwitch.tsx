"use client";

import { Segmented } from "@/components/ui";
import { useSettings } from "@/components/settings/SettingsProvider";
import type { Settings } from "@/lib/settings";

type Theme = Settings["theme"];

/** Day or night, one tap from every page. The same setting as on /settings. */
export function ThemeSwitch() {
  const { settings, update } = useSettings();
  return (
    <Segmented<Theme>
      label="Theme"
      value={settings.theme}
      onChange={(theme) => update({ theme })}
      options={[
        { value: "system", label: "Match device" },
        { value: "dark", label: "Dark" },
        { value: "light", label: "Light" },
      ]}
    />
  );
}
