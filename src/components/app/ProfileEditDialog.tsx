import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { INDUSTRIES } from "@/lib/constants";
import { Loader2 } from "lucide-react";

interface ProfileEditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function normalizeOptionalHttpsUrl(raw: string, label: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") {
      throw new Error(`${label} must start with https://`);
    }
    return parsed.toString();
  } catch (err) {
    if (err instanceof Error && err.message.includes("must start with https://")) {
      throw err;
    }
    throw new Error(`${label} is not a valid https:// URL`);
  }
}

export function ProfileEditDialog({ open, onOpenChange }: ProfileEditDialogProps) {
  const { profile, refresh } = useAuth();
  const [submitting, setSubmitting] = useState(false);

  // Form states
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [bannerUrl, setBannerUrl] = useState("");
  const [bio, setBio] = useState("");
  const [location, setLocation] = useState("");
  const [website, setWebsite] = useState("");
  const [linkedin, setLinkedin] = useState("");
  const [twitter, setTwitter] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [skills, setSkills] = useState("");
  const [industry, setIndustry] = useState("");
  const [community, setCommunity] = useState("");
  const [achievements, setAchievements] = useState("");

  // Sync latest profile values whenever dialog opens or async profile resolves
  useEffect(() => {
    if (!profile) return;
    setName(profile.name || "");
    setUsername(profile.username || "");
    setAvatarUrl(profile.avatar_url || "");
    setBannerUrl(profile.banner_url || "");
    setBio(profile.bio || "");
    setLocation(profile.location || "");
    setWebsite(profile.website || "");
    setLinkedin(profile.linkedin || "");
    setTwitter(profile.twitter || "");
    setWhatsapp(profile.whatsapp || "");
    setSkills(profile.skills?.join(", ") || "");
    setIndustry(profile.industry || "");
    setCommunity(profile.community || "");
    setAchievements(profile.achievements?.join(", ") || "");
  }, [profile, open]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;

    setSubmitting(true);
    try {
      const safeAvatar = normalizeOptionalHttpsUrl(avatarUrl, "Profile Photo URL");
      const safeBanner = normalizeOptionalHttpsUrl(bannerUrl, "Profile Banner URL");
      const safeWebsite = normalizeOptionalHttpsUrl(website, "Website");
      const safeLinkedin = normalizeOptionalHttpsUrl(linkedin, "LinkedIn");
      const safeTwitter = normalizeOptionalHttpsUrl(twitter, "X / Twitter");

      const skillsArray = skills
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s.length > 0);

      const achievementsArray = achievements
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s.length > 0);

      const { error } = await supabase
        .from("profiles")
        .update({
          name: name.trim() || profile.name,
          username: username.trim().toLowerCase() || null,
          avatar_url: safeAvatar,
          banner_url: safeBanner,
          bio: bio.trim() || null,
          location: location.trim() || null,
          website: safeWebsite,
          linkedin: safeLinkedin,
          twitter: safeTwitter,
          whatsapp: whatsapp.trim() || null,
          skills: skillsArray,
          industry: industry || null,
          community: community.trim() || null,
          achievements: achievementsArray,
        })
        .eq("id", profile.id);

      if (error) throw error;

      toast.success("Profile updated successfully!");
      await refresh();
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update profile");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border border-border text-foreground max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display font-bold text-foreground text-base">
            Edit Profile Details
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 my-2 text-left">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="prof-name" className="text-xs font-bold text-muted-foreground">Full Name</Label>
              <Input
                id="prof-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Sandra Cole"
                className="bg-muted/40 border-border text-xs text-foreground"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prof-username" className="text-xs font-bold text-muted-foreground">Username</Label>
              <Input
                id="prof-username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. sandracole"
                className="bg-muted/40 border-border text-xs text-foreground"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="prof-location" className="text-xs font-bold text-muted-foreground">Location</Label>
              <Input
                id="prof-location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Lagos, Nigeria"
                className="bg-muted/40 border-border text-xs text-foreground"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="prof-avatar" className="text-xs font-bold text-muted-foreground">Profile Photo URL</Label>
              <Input
                id="prof-avatar"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="https://..."
                className="bg-muted/40 border-border text-xs text-foreground"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prof-banner" className="text-xs font-bold text-muted-foreground">Profile Banner URL</Label>
              <Input
                id="prof-banner"
                value={bannerUrl}
                onChange={(e) => setBannerUrl(e.target.value)}
                placeholder="https://..."
                className="bg-muted/40 border-border text-xs text-foreground"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="prof-bio" className="text-xs font-bold text-muted-foreground">Bio</Label>
            <Textarea
              id="prof-bio"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell the community about yourself, your startups, or your skills..."
              rows={3}
              className="bg-muted/40 border-border text-xs text-foreground resize-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="prof-industry" className="text-xs font-bold text-muted-foreground">Industry</Label>
              <Select value={industry} onValueChange={setIndustry}>
                <SelectTrigger className="bg-muted/40 border-border text-xs text-foreground">
                  <SelectValue placeholder="Industry" />
                </SelectTrigger>
                <SelectContent className="bg-popover border border-border text-popover-foreground text-xs">
                  {INDUSTRIES.map((ind) => (
                    <SelectItem key={ind} value={ind} className="cursor-pointer focus:bg-muted">
                      {ind}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prof-community" className="text-xs font-bold text-muted-foreground">Community Name</Label>
              <Input
                id="prof-community"
                value={community}
                onChange={(e) => setCommunity(e.target.value)}
                placeholder="e.g. Wigwe Hub"
                className="bg-muted/40 border-border text-xs text-foreground"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prof-website" className="text-xs font-bold text-muted-foreground">Website</Label>
              <Input
                id="prof-website"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://mycompany.com"
                className="bg-muted/40 border-border text-xs text-foreground"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="prof-linkedin" className="text-xs font-bold text-muted-foreground">LinkedIn URL</Label>
              <Input
                id="prof-linkedin"
                value={linkedin}
                onChange={(e) => setLinkedin(e.target.value)}
                placeholder="https://linkedin.com/in/..."
                className="bg-muted/40 border-border text-xs text-foreground"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prof-twitter" className="text-xs font-bold text-muted-foreground">Twitter / X URL</Label>
              <Input
                id="prof-twitter"
                value={twitter}
                onChange={(e) => setTwitter(e.target.value)}
                placeholder="https://x.com/..."
                className="bg-muted/40 border-border text-xs text-foreground"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prof-whatsapp" className="text-xs font-bold text-muted-foreground">WhatsApp Phone</Label>
              <Input
                id="prof-whatsapp"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="e.g. +234..."
                className="bg-muted/40 border-border text-xs text-foreground"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="prof-skills" className="text-xs font-bold text-muted-foreground">Skills (comma-separated)</Label>
            <Input
              id="prof-skills"
              value={skills}
              onChange={(e) => setSkills(e.target.value)}
              placeholder="e.g. Product Management, Next.js, Financial Modeling"
              className="bg-muted/40 border-border text-xs text-foreground"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="prof-achievements" className="text-xs font-bold text-muted-foreground">Achievements (comma-separated)</Label>
            <Input
              id="prof-achievements"
              value={achievements}
              onChange={(e) => setAchievements(e.target.value)}
              placeholder="e.g. Wigwe University Top Innovator, Hackathon Winner"
              className="bg-muted/40 border-border text-xs text-foreground"
            />
          </div>

          <DialogFooter className="pt-3 border-t border-border">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="border-border text-xs font-bold"
            >
              Cancel
            </Button>
            <Button type="submit" variant="hero" disabled={submitting} className="text-xs font-bold">
              {submitting ? <Loader2 className="size-4 animate-spin mr-2" /> : null}
              Save Profile
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
