export interface MenuItem {
  title: string;
  icon: string;
  subtitle: string;
  path: string;
  action: () => void;
}
