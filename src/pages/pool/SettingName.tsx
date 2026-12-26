import * as React from 'react';
import { settingName } from '@/lib/settings';
import { cn } from '@/lib/utils';

/** A setting's key, breaking only after an underscore when it doesn't fit: pillar_weight_ / relationship. */
export function KeyName({ name }: { name: string | undefined }) {
  const parts = (name ?? '').split('_');
  return (
    <>
      {parts.map((part, i) => (
        <React.Fragment key={i}>
          {part}
          {i < parts.length - 1 ? (
            <>
              _<wbr />
            </>
          ) : null}
        </React.Fragment>
      ))}
    </>
  );
}

/** A setting's raw key, in small grey type under its readable name. */
export function SettingKey({ settingKey, className }: { settingKey: string | undefined; className?: string }) {
  return (
    <span className={cn('font-mono text-xs font-normal text-muted [overflow-wrap:normal]', className)}>
      <KeyName name={settingKey} />
    </span>
  );
}

/** A setting's readable name with its raw key under it: "Network share" over anv_network_share. */
export function SettingName({ settingKey, className }: { settingKey: string | undefined; className?: string }) {
  return (
    <span className={cn('flex flex-col gap-0.5', className)}>
      <span>{settingName(settingKey)}</span>
      <SettingKey settingKey={settingKey} />
    </span>
  );
}
