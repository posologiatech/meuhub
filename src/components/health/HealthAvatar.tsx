import { useState } from "react";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";

export interface BodyRegion {
  region_id: string;
  status: "normal" | "attention" | "alert";
  summary: string;
  related_findings?: string[];
}

interface HealthAvatarProps {
  regions: BodyRegion[];
  className?: string;
}

const regionColors = {
  normal: { fill: "hsl(var(--primary) / 0.25)", stroke: "hsl(var(--primary))" },
  attention: { fill: "hsl(45 93% 47% / 0.35)", stroke: "hsl(45 93% 47%)" },
  alert: { fill: "hsl(var(--destructive) / 0.35)", stroke: "hsl(var(--destructive))" },
};

const statusLabels: Record<string, string> = {
  normal: "Normal",
  attention: "Atenção",
  alert: "Alerta",
};

const statusBadgeClass: Record<string, string> = {
  normal: "bg-primary/20 text-primary border-primary/30",
  attention: "bg-yellow-500/20 text-yellow-700 dark:text-yellow-400 border-yellow-500/30",
  alert: "bg-destructive/20 text-destructive border-destructive/30",
};

const regionLabels: Record<string, string> = {
  head: "Cabeça",
  chest: "Tórax",
  abdomen: "Abdômen",
  left_arm: "Braço Esquerdo",
  right_arm: "Braço Direito",
  left_leg: "Perna Esquerda",
  right_leg: "Perna Direita",
  back: "Costas",
  pelvis: "Pelve",
};

function RegionPath({ regionId, d, region, transform }: { regionId: string; d: string; region?: BodyRegion; transform?: string }) {
  const status = region?.status || "normal";
  const colors = regionColors[status];

  const content = (
    <path
      d={d}
      transform={transform}
      fill={colors.fill}
      stroke={colors.stroke}
      strokeWidth="2"
      className="cursor-pointer transition-all duration-200 hover:opacity-80"
      style={{ filter: status === "alert" ? "drop-shadow(0 0 6px hsl(var(--destructive) / 0.5))" : status === "attention" ? "drop-shadow(0 0 4px hsl(45 93% 47% / 0.4))" : "none" }}
    />
  );

  if (!region) return content;

  return (
    <Popover>
      <PopoverTrigger asChild>{content}</PopoverTrigger>
      <PopoverContent className="w-72" side="right">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h4 className="font-semibold text-sm text-foreground">{regionLabels[regionId] || regionId}</h4>
            <Badge variant="outline" className={cn("text-[10px]", statusBadgeClass[status])}>
              {statusLabels[status]}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">{region.summary}</p>
          {region.related_findings && region.related_findings.length > 0 && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-foreground">Achados:</p>
              {region.related_findings.map((f, i) => (
                <p key={i} className="text-xs text-muted-foreground">• {f}</p>
              ))}
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export default function HealthAvatar({ regions, className }: HealthAvatarProps) {
  const getRegion = (id: string) => regions.find((r) => r.region_id === id);

  return (
    <div className={cn("flex justify-center", className)}>
      <svg viewBox="0 0 200 440" width="200" height="440" className="select-none">
        {/* Head */}
        <RegionPath
          regionId="head"
          d="M85 10 Q85 0 100 0 Q115 0 115 10 L118 35 Q118 55 100 58 Q82 55 82 35 Z"
          region={getRegion("head")}
        />
        {/* Neck */}
        <rect x="93" y="58" width="14" height="14" rx="3" fill="hsl(var(--muted))" stroke="hsl(var(--border))" strokeWidth="1" />

        {/* Chest */}
        <RegionPath
          regionId="chest"
          d="M60 72 Q58 72 56 78 L48 120 Q47 130 55 132 L90 138 Q100 139 110 138 L145 132 Q153 130 152 120 L144 78 Q142 72 140 72 Z"
          region={getRegion("chest")}
        />

        {/* Abdomen */}
        <RegionPath
          regionId="abdomen"
          d="M55 132 L52 180 Q51 195 60 200 L90 208 Q100 210 110 208 L140 200 Q149 195 148 180 L145 132 L110 138 Q100 139 90 138 Z"
          region={getRegion("abdomen")}
        />

        {/* Pelvis */}
        <RegionPath
          regionId="pelvis"
          d="M60 200 L56 230 Q55 240 65 242 L90 246 Q100 247 110 246 L135 242 Q145 240 144 230 L140 200 L110 208 Q100 210 90 208 Z"
          region={getRegion("pelvis")}
        />

        {/* Right Arm (viewer's left) */}
        <RegionPath
          regionId="right_arm"
          d="M56 78 L38 82 Q30 84 26 96 L16 160 Q12 175 18 180 L26 182 Q32 178 34 168 L44 120 L48 120 L55 132 L52 100 Z"
          region={getRegion("right_arm")}
        />

        {/* Left Arm (viewer's right) */}
        <RegionPath
          regionId="left_arm"
          d="M144 78 L162 82 Q170 84 174 96 L184 160 Q188 175 182 180 L174 182 Q168 178 166 168 L156 120 L152 120 L145 132 L148 100 Z"
          region={getRegion("left_arm")}
        />

        {/* Right Leg (viewer's left) */}
        <RegionPath
          regionId="right_leg"
          d="M65 242 L62 310 Q60 340 58 370 L54 410 Q53 425 60 428 L72 430 Q78 428 76 415 L80 370 Q82 340 84 310 L90 246 Z"
          region={getRegion("right_leg")}
        />

        {/* Left Leg (viewer's right) */}
        <RegionPath
          regionId="left_leg"
          d="M135 242 L138 310 Q140 340 142 370 L146 410 Q147 425 140 428 L128 430 Q122 428 124 415 L120 370 Q118 340 116 310 L110 246 Z"
          region={getRegion("left_leg")}
        />
      </svg>
    </div>
  );
}
