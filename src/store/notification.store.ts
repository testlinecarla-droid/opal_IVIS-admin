/**
 * @deprecated Notifications use Sonner toasts in UI; legacy queue types live on `AppState`.
 * In-app notification queue: `useAppStore` → addNotification / removeNotification.
 */
export type { Notification, NotificationType } from '@/types/store.interface';
