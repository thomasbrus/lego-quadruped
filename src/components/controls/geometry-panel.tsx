import { Separator } from "@/components/ui/separator";
import { Text } from "@/components/ui/text";
import { m } from "@/paraglide/messages";
import { LEG_IDS, type RobotConfig } from "@/robot";

interface GeometryPanelProps {
  config: RobotConfig;
}

export function GeometryPanel({ config }: GeometryPanelProps) {
  const { body, leg, drive, mounts } = config;
  const studs = m.common_studs();
  const deg = m.common_deg();

  return (
    <div className="flex flex-col gap-5">
      <Text variant="body" tone="muted">
        {m.geometry_intro()}
      </Text>

      <section className="flex flex-col gap-2">
        <Text variant="eyebrow" tone="default">
          {m.geometry_body_heading()}
        </Text>
        <SpecRow
          label={m.geometry_body_size()}
          value={`${body.length} × ${body.width} × ${body.height} ${studs}`}
        />
        <SpecRow
          label={m.geometry_body_nominal_height()}
          value={`${body.nominalHeight} ${studs}`}
        />
      </section>

      <Separator />

      <section className="flex flex-col gap-2">
        <Text variant="eyebrow" tone="default">
          {m.geometry_leg_heading()}
        </Text>
        <SpecRow
          label={m.geometry_rail_length()}
          value={`${leg.railLength} ${studs}`}
        />
        <SpecRow
          label={m.geometry_link_length()}
          value={`${leg.linkLength} ${studs}`}
        />
        <SpecRow
          label={m.geometry_coupler_width()}
          value={`${leg.couplerWidth} ${studs}`}
        />
        <SpecRow
          label={m.geometry_tire_offset()}
          value={`${leg.tireOffset} ${studs}`}
        />
        <SpecRow
          label={m.geometry_tire_radius()}
          value={`${leg.tireRadius} ${studs}`}
        />
        <SpecRow
          label={m.geometry_rear_slider_range()}
          value={`[${leg.rearSliderRange[0]}, ${leg.rearSliderRange[1]}] ${studs}`}
        />
        <SpecRow
          label={m.geometry_front_slider_range()}
          value={`[${leg.frontSliderRange[0]}, ${leg.frontSliderRange[1]}] ${studs}`}
        />
        <SpecRow
          label={m.geometry_min_slider_sep()}
          value={`${leg.minSliderSeparation} ${studs}`}
        />
        <SpecRow
          label={m.geometry_hip_roll_range()}
          value={`[${leg.hipRollRangeDeg[0]}${deg}, ${leg.hipRollRangeDeg[1]}${deg}]`}
        />
        <SpecRow
          label={m.geometry_rail_offsets()}
          value={`${leg.railLateralOffset} / ${leg.railVerticalOffset} ${studs}`}
        />
      </section>

      <Separator />

      <section className="flex flex-col gap-2">
        <Text variant="eyebrow" tone="default">
          {m.geometry_drive_heading()}
        </Text>
        <SpecRow
          label={m.geometry_worm_pitch()}
          value={`${drive.wormStudsPerMotorRev} ${studs}/rev`}
        />
        <SpecRow
          label={m.geometry_hip_ratio()}
          value={`${drive.hipTurntableGearRatio.toFixed(2)}:1`}
        />
      </section>

      <Separator />

      <section className="flex flex-col gap-2">
        <Text variant="eyebrow" tone="default">
          {m.geometry_mounts_heading()}
        </Text>
        <div className="flex flex-col gap-2">
          {LEG_IDS.map((id) => {
            const mount = mounts[id];
            return (
              <div
                key={id}
                className="flex flex-col gap-1 rounded-lg border border-border bg-muted/40 p-2.5"
              >
                <Text variant="heading">{id}</Text>
                <SpecRow
                  label={m.geometry_mount_pos()}
                  value={`(${mount.position.x}, ${mount.position.y}, ${mount.position.z})`}
                />
                <SpecRow
                  label={m.geometry_mount_rot()}
                  value={`(${mount.orientation.roll}${deg}, ${mount.orientation.pitch}${deg}, ${mount.orientation.yaw}${deg})`}
                />
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function SpecRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <Text variant="body" tone="muted">
        {label}
      </Text>
      <Text variant="mono" tone="default">
        {value}
      </Text>
    </div>
  );
}
