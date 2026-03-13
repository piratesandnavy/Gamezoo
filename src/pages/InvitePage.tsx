import { useEffect } from "react";
import { useParams, Navigate } from "react-router-dom";

const REFERRAL_KEY = "gamezoo_referrer";

export default function InvitePage() {
  const { username } = useParams<{ username: string }>();

  useEffect(() => {
    if (username) {
      localStorage.setItem(REFERRAL_KEY, username);
    }
  }, [username]);

  // Redirect to login/signup page
  return <Navigate to="/login?ref=invite" replace />;
}
