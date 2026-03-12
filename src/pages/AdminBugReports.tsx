import { useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Navigate } from "react-router-dom";
import { Bug, Trash2, ExternalLink, Loader2, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import Footer from "@/components/Footer";
import { toast } from "sonner";

export default function AdminBugReports() {
  const { isAuthenticated, user } = useAuth();
  const queryClient = useQueryClient();
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  // Check if user has admin role
  const { data: isAdmin, isLoading: roleLoading } = useQuery({
    queryKey: ["admin-role", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user!.id)
        .eq("role", "admin")
        .maybeSingle();
      if (error) return false;
      return !!data;
    },
    enabled: isAuthenticated && !!user?.id,
  });

  // Fetch all bug reports
  const { data: reports, isLoading } = useQuery({
    queryKey: ["admin-bug-reports"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("bug_reports")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: isAdmin === true,
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("bug_reports").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-bug-reports"] });
      toast.success("Bug report deleted");
    },
    onError: () => toast.error("Failed to delete"),
  });

  if (!isAuthenticated) return <Navigate to="/login" />;
  if (roleLoading) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-4rem)]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }
  if (!isAdmin) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-4rem)] gap-4">
        <Shield className="h-12 w-12 text-destructive" />
        <p className="font-display text-lg tracking-wider text-foreground">ACCESS DENIED</p>
        <p className="text-sm text-muted-foreground">You don't have admin privileges.</p>
      </div>
    );
  }

  return (
    <>
      <div className="container max-w-4xl py-8 space-y-6">
        <div className="flex items-center gap-3">
          <Bug className="h-6 w-6 text-destructive" />
          <h1 className="font-display text-2xl font-black tracking-wide text-foreground">
            BUG REPORTS
          </h1>
          <span className="ml-auto text-sm text-muted-foreground font-display">
            {reports?.length || 0} reports
          </span>
        </div>

        <AnimatePresence>
          {reports?.map((report) => (
            <motion.div
              key={report.id}
              layout
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, x: -50 }}
              className="rounded-xl gradient-card neon-border p-4 space-y-3"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-display text-sm tracking-wider text-foreground">
                    {report.game_name}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {new Date(report.created_at).toLocaleDateString()} — {new Date(report.created_at).toLocaleTimeString()}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-destructive hover:bg-destructive/10"
                  onClick={() => deleteMutation.mutate(report.id)}
                  disabled={deleteMutation.isPending}
                >
                  {deleteMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Trash2 className="h-4 w-4" />
                  )}
                </Button>
              </div>
              <p className="text-sm text-muted-foreground">{report.description}</p>
              {report.screenshot_url && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setSelectedImage(report.screenshot_url)}
                    className="text-xs text-primary hover:underline flex items-center gap-1"
                  >
                    <ExternalLink className="h-3 w-3" />
                    View Screenshot
                  </button>
                </div>
              )}
            </motion.div>
          ))}

          {reports?.length === 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center py-12 space-y-2"
            >
              <Bug className="h-8 w-8 text-muted-foreground/40 mx-auto" />
              <p className="text-muted-foreground text-sm">No bug reports yet</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {selectedImage && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm"
          onClick={() => setSelectedImage(null)}
        >
          <img
            src={selectedImage}
            alt="Bug screenshot"
            className="max-w-[90vw] max-h-[90vh] rounded-xl border border-border"
          />
        </motion.div>
      )}

      <Footer />
    </>
  );
}
