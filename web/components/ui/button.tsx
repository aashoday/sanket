import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const variants = cva(
    "inline-flex min-w-target shrink-0 items-center justify-center gap-2 rounded-lg border-2 border-transparent text-sm font-bold whitespace-nowrap transition-colors select-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
    {
        variants: {
            variant: {
                default: "bg-primary text-primary-foreground hover:bg-primary/90",
                outline: "border-input bg-card text-foreground hover:bg-muted",
                secondary: "bg-secondary text-secondary-foreground hover:bg-accent",
                ghost: "text-primary hover:bg-accent",
                destructive: "border-destructive bg-card text-destructive hover:bg-danger-soft",
                danger: "bg-[#b3261e] text-white hover:bg-[#b3261e]/90",
                // These are for the brand panels.
                sun: "bg-saffron text-night hover:bg-saffron/85",
                "outline-night": "border-night text-night hover:bg-night/10",
                clear: "border-white/70 text-white hover:bg-white/15",
                night: "bg-night text-white hover:bg-night/85",
                link: "text-primary underline underline-offset-4",
            },
            size: {
                default: "min-h-target px-4",
                sm: "min-h-target px-3 text-[13px]",
                lg: "min-h-12 px-6 text-base",
                icon: "size-target",
            },
        },
        defaultVariants: { variant: "default", size: "default" },
    },
);

/** The classes of a button, for a link that looks like one. `cn` removes the classes that lose. */
const buttonVariants = (props?: Parameters<typeof variants>[0]) => cn(variants(props));

function Button({
    className,
    variant = "default",
    size = "default",
    ...props
}: ButtonPrimitive.Props & VariantProps<typeof variants>) {
    return (
        <ButtonPrimitive
            data-slot="button"
            className={
                typeof className === "function"
                    ? (state) => cn(buttonVariants({ variant, size }), className(state))
                    : buttonVariants({ variant, size, className })
            }
            {...props}
        />
    );
}

export { Button, buttonVariants };
