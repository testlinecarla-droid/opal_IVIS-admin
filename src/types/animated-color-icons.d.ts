declare module '@animated-color-icons/lucide-react';

// Deep per-icon imports (e.g. '@animated-color-icons/lucide-react/CalendarCheck2')
// bypass the barrel's flat index.js so dev-mode webpack can tree-shake instead
// of compiling all ~1,900 icon modules for a couple of named imports.
declare module '@animated-color-icons/lucide-react/*' {
  import type { ForwardRefExoticComponent, RefAttributes, SVGProps } from 'react';

  export interface AnimatedLucideIconProps extends SVGProps<SVGSVGElement> {
    size?: number | string;
    color?: string;
    primaryColor?: string;
    secondaryColor?: string;
    strokeWidth?: number | string;
    label?: string;
  }

  const Icon: ForwardRefExoticComponent<AnimatedLucideIconProps & RefAttributes<SVGSVGElement>>;
  export default Icon;
}
