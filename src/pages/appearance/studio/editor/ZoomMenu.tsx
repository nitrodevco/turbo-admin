import { ChevronDown, Minus, Plus } from 'lucide-react';

import { cx } from '#/lib/cx';

import { MenuItem, MenuRule, Popover } from './Popover';
import { ZOOM_STEPS, type ZoomAction } from './zoom';

/** The canvas bars' zoom: the zoom drawn, and in its menu zoom in and out, Fit, and every zoom the canvas rests on. */
export const ZoomMenu = ({ zoom, onZoom }: { zoom: number; onZoom: (action: ZoomAction) => void }) => (
    <Popover
        align="right"
        className="w-48 p-1.5"
        trigger={(open, toggle) => (
            <button
                type="button"
                title="Zoom"
                aria-label={`Zoom: ${Math.round(zoom * 100)}%`}
                aria-expanded={open}
                onClick={toggle}
                className={cx('flex h-8 w-16 shrink-0 items-center justify-center gap-0.5 rounded-md text-[12px] font-medium tabular-nums transition-colors', open ? 'bg-subtle' : 'hover:bg-subtle')}
            >
                {`${Math.round(zoom * 100)}%`}
                <ChevronDown className="size-3 text-muted" />
            </button>
        )}
    >
        {close => (
            <div role="menu" aria-label="Zoom">
                <MenuItem icon={<Plus />} label="Zoom in" hint="Ctrl wheel" onClick={() => onZoom('in')} />
                <MenuItem icon={<Minus />} label="Zoom out" hint="Pinch" onClick={() => onZoom('out')} />
                <MenuItem
                    icon={<span className="text-[9px] font-bold">FIT</span>}
                    label="Fit"
                    hint="Shift 1"
                    onClick={() => {
                        onZoom('fit');
                        close();
                    }}
                />
                <MenuRule />
                {ZOOM_STEPS.map(step => (
                    <MenuItem
                        key={step}
                        icon={Math.abs(zoom - step) < 0.001 ? <span className="size-1.5 rounded-full bg-accent" /> : null}
                        label={`${step * 100}%`}
                        hint={step === 1 ? 'Shift 0' : undefined}
                        onClick={() => {
                            onZoom(step);
                            close();
                        }}
                    />
                ))}
            </div>
        )}
    </Popover>
);
