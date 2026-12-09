
import { useEffect, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { supabase } from "./supabase";

export default function NotificationBell({ userId, destination, onNavigate }) {
  const [notifications, setNotifications] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  async function loadNotifications() {
    if (!supabase || !userId) return;

    const { data, error } = await supabase
      .from("notifications")
      .select("id, notification_type, title, body, read_at, created_at, enquiry_id")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(20);

    if (!error) {
      setNotifications(data || []);
    } else {
      console.error("Notification loading failed:", error.message);
    }

    setLoading(false);
  }

  useEffect(() => {
    if (!supabase || !userId) return;

    loadNotifications();

    const channel = supabase
      .channel(`notifications-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`
        },
        () => loadNotifications()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);

  const unreadCount = notifications.filter(
    (item) => !item.read_at
  ).length;

  async function openNotification(item) {
    if (!item.read_at) {
      const readAt = new Date().toISOString();

      const { error } = await supabase
        .from("notifications")
        .update({ read_at: readAt })
        .eq("id", item.id);

      if (!error) {
        setNotifications((current) =>
          current.map((notification) =>
            notification.id === item.id
              ? { ...notification, read_at: readAt }
              : notification
          )
        );
      } else {
        console.error("Could not mark notification as read:", error.message);
      }
    }

    setOpen(false);
    onNavigate(destination);
  }

  async function markAllRead() {
    const unread = notifications.filter((item) => !item.read_at);
    if (!unread.length) return;

    const readAt = new Date().toISOString();

    const { error } = await supabase
      .from("notifications")
      .update({ read_at: readAt })
      .eq("user_id", userId)
      .is("read_at", null);

    if (error) {
      console.error("Could not mark notifications as read:", error.message);
      return;
    }

    setNotifications((current) =>
      current.map((item) =>
        item.read_at ? item : { ...item, read_at: readAt }
      )
    );
  }

  return (
    <div className="notification-wrap">
      <button
        type="button"
        className="notification-trigger"
        onClick={() => setOpen(!open)}
        aria-label={`Notifications, ${unreadCount} unread`}
        aria-expanded={open}
      >
        <Bell size={20} />

        {unreadCount > 0 && (
          <span className="notification-count">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <button
            className="notification-backdrop"
            onClick={() => setOpen(false)}
            aria-label="Close notifications"
          />

          <section className="notification-panel">
            <div className="notification-heading">
              <div>
                <h3>Notifications</h3>
                <small>{unreadCount} unread</small>
              </div>

              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="mark-all-read"
                >
                  <CheckCheck size={15} />
                  Mark all read
                </button>
              )}
            </div>

            <div className="notification-list">
              {loading ? (
                <p className="notification-empty">Loading notifications...</p>
              ) : notifications.length === 0 ? (
                <p className="notification-empty">
                  You're all caught up. No notifications yet.
                </p>
              ) : (
                notifications.map((item) => (
                  <button
                    type="button"
                    key={item.id}
                    className={`notification-item ${
                      !item.read_at ? "unread" : ""
                    }`}
                    onClick={() => openNotification(item)}
                  >
                    <span className="notification-dot" />

                    <span className="notification-content">
                      <strong>{item.title}</strong>
                      <span>{item.body}</span>
                      <small>
                        {new Date(item.created_at).toLocaleString()}
                      </small>
                    </span>
                  </button>
                ))
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
