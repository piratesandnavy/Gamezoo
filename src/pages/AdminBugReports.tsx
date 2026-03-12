import { useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Navigate } from "react-router-dom";
import {
  Bug, Trash2, ExternalLink, Loader2, Shield, CheckCircle2,
  AlertTriangle, Eye, MessageSquare, ChevronDown, ChevronUp,
  CircleDot, Wrench, XCircle, Filter,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { Textarea } from "@/components/ui/textarea";

type BugStatus = "new" | "confirmed" | "in_progress" | "fixed" | "closed";

const STATUS_CONFIG: Record<BugStatus, { label: string; icon: React.ReactNode; color: string; bg: string }> = {
  new: { label: "New", icon: <CircleDot className="h-3.5 w-3.5" />, color: "text-primary", bg: "bg-primary/10 border-primary/20" },
  confirmed: { label: "Confirmed", icon: <AlertTriangle className="h-3.5 w-3.5" />, color: "text-neon-yellow", bg: "bg-neon-yellow/10 border-neon-yellow/20" },
  in_progress: { label: "In Progress", icon: <Wrench className="h-3.5 w-3.5" />, color: "text-secondary", bg: "bg-secondary/10 border-secondary/20" },
  fixed: { label: "Fixed", icon: <CheckCircle2 className="h-3.5 w-3.5" />, color: "text-neon-green", bg: "bg-neon-green/10 border-neon-green/20" },
  closed: { label: "Closed", icon: <XCircle className="h-3.5 w-3.5" />, color: "text-muted-foreground", bg: "bg-muted/50 border-border/30" },
};

const STATUS_FLOW: BugStatus[] = ["new", "confirmed", "in_progress", "fixed", "closed"];

export default function AdminBugReports() {
  const { isAuthenticated, user } = useAuth();
  const queryClient = useQueryClient();
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<BugStatus | "all">("all");
  const [editingResponse, setEditingResponse] = useState<Record<string, string>>({});
  const [editingNotes, setEditingNotes] = useState<Record<string, string>>({});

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

  const updateMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Record<string, unknown> }) => {
      const { error } = await supabase
        .from("bug_reports")
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-bug-reports"] });
      toast.success("Bug report updated");
    },
    onError: () => toast.error("Failed to update"),
  });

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

  const filteredReports = reports?.filter(r =>
    filterStatus === "all" ? true : (r.status ?? "new") === filterStatus
  ) ?? [];

  const statusCounts = reports?.reduce((acc, r) => {
    const s = (r.status ?? "new") as BugStatus;
    acc[s] = (acc[s] || 0) + 1;
    return acc;
  }, {} as Record<string, number>) ?? {};

  return (
    <>
      <div className="container max-w-4xl py-8 space-y-6">
        {/* Header */}
        <div className="flex items-center gap-3">
          <Bug className="h-6 w-6 text-destructive" />
          <h1 className="font-display text-2xl font-black tracking-wide text-foreground">BUG REPORTS</h1>
          <span className="ml-auto text-sm text-muted-foreground font-display">{reports?.length || 0} total</span>
        </div>

        {/* Status filter tabs */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setFilterStatus("all")}
            className={`px-3 py-1.5 rounded-lg text-xs font-display tracking-wider border transition-colors ${filterStatus === "all" ? "bg-foreground/10 border-foreground/20 text-foreground" : "bg-muted/30 border-border/30 text-muted-foreground hover:text-foreground"}`}
          >
            <Filter className="h-3 w-3 inline mr-1" />ALL ({reports?.length || 0})
          </button>
          {STATUS_FLOW.map(s => (
            <button
              key={s}
              onClick={() => setFilterStatus(s)}
              className={`px-3 py-1.5 rounded-lg text-xs font-display tracking-wider border transition-colors flex items-center gap-1.5 ${filterStatus === s ? `${STATUS_CONFIG[s].bg} ${STATUS_CONFIG[s].color}` : "bg-muted/30 border-border/30 text-muted-foreground hover:text-foreground"}`}
            >
              {STATUS_CONFIG[s].icon}
              {STATUS_CONFIG[s].label} ({statusCounts[s] || 0})
            </button>
          ))}
        </div>

        {/* Reports list */}
        <AnimatePresence>
          {filteredReports.map((report) => {
            const status = (report.status ?? "new") as BugStatus;
            const cfg = STATUS_CONFIG[status];
            const isExpanded = expandedId === report.id;
            const responseText = editingResponse[report.id] ?? (report.admin_response || "");
            const notesText = editingNotes[report.id] ?? (report.admin_notes || "");

            return (
              <motion.div
                key={report.id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -50 }}
                className="rounded-xl gradient-card neon-border overflow-hidden"
              >
                {/* Main row */}
                <div
                  className="p-4 cursor-pointer hover:bg-muted/20 transition-colors"
                  onClick={() => setExpandedId(isExpanded ? null : report.id)}
                >
                  <div className="flex items-start gap-3">
                    {/* Status badge */}
                    <span className={`shrink-0 mt-0.5 flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-display tracking-wider border ${cfg.bg} ${cfg.color}`}>
                      {cfg.icon} {cfg.label}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-display text-sm tracking-wider text-foreground">{report.game_name}</p>
                        {report.screenshot_url && <ExternalLink className="h-3 w-3 text-muted-foreground shrink-0" />}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{report.description}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[10px] text-muted-foreground font-display">
                        {new Date(report.created_at).toLocaleDateString()}
                      </span>
                      {isExpanded ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                    </div>
                  </div>
                </div>

                {/* Expanded detail panel */}
                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="px-4 pb-4 space-y-4 border-t border-border/20 pt-4">
                        {/* Full description */}
                        <div>
                          <p className="text-[10px] font-display tracking-wider text-muted-foreground mb-1">DESCRIPTION</p>
                          <p className="text-sm text-foreground bg-muted/30 rounded-lg p-3">{report.description}</p>
                        </div>

                        {/* Screenshot */}
                        {report.screenshot_url && (
                          <div>
                            <p className="text-[10px] font-display tracking-wider text-muted-foreground mb-1">SCREENSHOT</p>
                            <button
                              onClick={() => setSelectedImage(report.screenshot_url)}
                              className="block rounded-lg overflow-hidden border border-border/30 hover:border-primary/40 transition-colors max-w-xs"
                            >
                              <img src={report.screenshot_url} alt="Bug screenshot" className="w-full h-auto max-h-40 object-cover" />
                            </button>
                          </div>
                        )}

                        {/* Status actions */}
                        <div>
                          <p className="text-[10px] font-display tracking-wider text-muted-foreground mb-2">STATUS</p>
                          <div className="flex flex-wrap gap-1.5">
                            {STATUS_FLOW.map(s => (
                              <Button
                                key={s}
                                variant="outline"
                                size="sm"
                                disabled={status === s || updateMutation.isPending}
                                onClick={(e) => { e.stopPropagation(); updateMutation.mutate({ id: report.id, updates: { status: s } }); }}
                                className={`text-[10px] font-display tracking-wider h-7 gap-1 ${status === s ? `${STATUS_CONFIG[s].bg} ${STATUS_CONFIG[s].color} border` : "border-border/30"}`}
                              >
                                {STATUS_CONFIG[s].icon} {STATUS_CONFIG[s].label}
                              </Button>
                            ))}
                          </div>
                        </div>

                        {/* Internal admin notes */}
                        <div>
                          <p className="text-[10px] font-display tracking-wider text-muted-foreground mb-1 flex items-center gap-1">
                            <Eye className="h-3 w-3" /> INTERNAL NOTES (admin only)
                          </p>
                          <Textarea
                            value={notesText}
                            onChange={(e) => setEditingNotes(prev => ({ ...prev, [report.id]: e.target.value }))}
                            placeholder="Add internal notes about this bug..."
                            className="text-sm min-h-[60px] bg-muted/20 border-border/30 resize-none"
                          />
                          {editingNotes[report.id] !== undefined && editingNotes[report.id] !== (report.admin_notes || "") && (
                            <Button
                              size="sm"
                              className="mt-2 h-7 text-[10px] font-display tracking-wider"
                              onClick={() => updateMutation.mutate({ id: report.id, updates: { admin_notes: notesText } })}
                              disabled={updateMutation.isPending}
                            >
                              Save Notes
                            </Button>
                          )}
                        </div>

                        {/* Response to reporter */}
                        <div>
                          <p className="text-[10px] font-display tracking-wider text-muted-foreground mb-1 flex items-center gap-1">
                            <MessageSquare className="h-3 w-3" /> RESPONSE TO REPORTER (visible to user)
                          </p>
                          <Textarea
                            value={responseText}
                            onChange={(e) => setEditingResponse(prev => ({ ...prev, [report.id]: e.target.value }))}
                            placeholder="Write a response the reporter can see..."
                            className="text-sm min-h-[60px] bg-muted/20 border-border/30 resize-none"
                          />
                          {editingResponse[report.id] !== undefined && editingResponse[report.id] !== (report.admin_response || "") && (
                            <Button
                              size="sm"
                              className="mt-2 h-7 text-[10px] font-display tracking-wider"
                              onClick={() => updateMutation.mutate({ id: report.id, updates: { admin_response: responseText } })}
                              disabled={updateMutation.isPending}
                            >
                              Send Response
                            </Button>
                          )}
                        </div>

                        {/* Meta + delete */}
                        <div className="flex items-center justify-between pt-2 border-t border-border/20">
                          <div className="text-[10px] text-muted-foreground font-display space-y-0.5">
                            <p>Created: {new Date(report.created_at).toLocaleString()}</p>
                            {report.updated_at && report.updated_at !== report.created_at && (
                              <p>Updated: {new Date(report.updated_at).toLocaleString()}</p>
                            )}
                            {report.user_id && <p className="truncate max-w-[200px]">Reporter: {report.user_id}</p>}
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 text-[10px] font-display tracking-wider text-destructive hover:bg-destructive/10 gap-1"
                            onClick={() => deleteMutation.mutate(report.id)}
                            disabled={deleteMutation.isPending}
                          >
                            <Trash2 className="h-3 w-3" /> Delete
                          </Button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}

          {filteredReports.length === 0 && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center py-12 space-y-2">
              <Bug className="h-8 w-8 text-muted-foreground/40 mx-auto" />
              <p className="text-muted-foreground text-sm">
                {filterStatus === "all" ? "No bug reports yet" : `No ${STATUS_CONFIG[filterStatus].label.toLowerCase()} reports`}
              </p>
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
          <img src={selectedImage} alt="Bug screenshot" className="max-w-[90vw] max-h-[90vh] rounded-xl border border-border" />
        </motion.div>
      )}
    </>
  );
}
