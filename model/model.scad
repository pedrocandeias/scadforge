// ============================================
// Zen Garden Sand Stamp - Fully Parametric
// ============================================
// Creates concentric ripple patterns for zen garden sand
// Print with ripple side DOWN (facing build plate) for best detail
// Optimized for 0.4mm nozzle FDM printing
//
// Author: ScadForge
// License: CC BY-SA 4.0
// ============================================

/* [Size] */
// Total diameter of the stamp (mm)
diameter = 45; // [20:1:60]

// Number of concentric rings
rings = 8; // [2:1:10]

// Height from valley to peak (mm)
ripple_height = 7; // [2:0.5:10]

// Base thickness on back of stamp (mm)
base_thickness = 3.5; // [1:0.5:5]

/* [Wave Shape] */
// Wave profile type
wave_type = "sine"; // [sine:Smooth Sine Wave, cosine:Cosine (pointed peaks), triangle:Triangle/Sawtooth, rounded:Rounded Peaks, square:Terraced Steps]

// Wave sharpness (lower = sharper peaks)
sharpness = 1.0; // [0.3:0.1:2.0]

// Invert the pattern (swap peaks and valleys)
invert_pattern = false;

/* [Center] */
// Center style
center_style = "peak"; // [peak:Raised Peak, valley:Sunken Valley, flat:Flat Plateau, dome:Smooth Dome, point:Sharp Point]

// Center plateau size (fraction of first ring, for flat/dome)
center_size = 0.6; // [0.2:0.1:0.9]

/* [Edge] */
// Edge style
edge_style = "fade"; // [fade:Fade to Base, peak:End on Peak, valley:End in Valley, wall:Vertical Wall]

// Edge wall height (for wall style, mm)
wall_height = 3; // [1:0.5:8]

// Add a rim/lip around edge
add_rim = false;

// Rim width (mm)
rim_width = 1.5; // [0.8:0.1:3]

// Rim height above peaks (mm)
rim_height = 1; // [0.5:0.5:3]

/* [Advanced] */
// Resolution (higher = smoother but slower)
resolution = 120; // [60:Low (fast), 90:Medium, 120:High, 180:Ultra]

// Add grip texture to back
add_grip = false;

// Grip pattern
grip_pattern = "rings"; // [rings:Concentric Rings, grid:Grid Pattern, knurl:Diamond Knurl]

/* [Hidden] */
$fn = resolution;

// ============================================
// Calculated Values
// ============================================
ring_width = (diameter / 2) / rings;
total_height = ripple_height + base_thickness;

// ============================================
// Wave Functions
// ============================================

// Attempt to use a function based on wave_type
// Since OpenSCAD doesn't have switch, we use ternary cascade
function wave_value(pos) =
    wave_type == "sine" ? sine_wave(pos) :
    wave_type == "cosine" ? cosine_wave(pos) :
    wave_type == "triangle" ? triangle_wave(pos) :
    wave_type == "rounded" ? rounded_wave(pos) :
    wave_type == "square" ? square_wave(pos) :
    sine_wave(pos); // default

// Sine wave - smooth, natural looking
function sine_wave(pos) = (sin(pos * 360) + 1) / 2;

// Cosine wave - starts at peak in center
function cosine_wave(pos) = (cos(pos * 360) + 1) / 2;

// Triangle wave - linear peaks and valleys
function triangle_wave(pos) =
    let(t = pos % 1)
    t < 0.5 ? t * 2 : 2 - t * 2;

// Rounded wave - adjustable peak sharpness
function rounded_wave(pos) =
    pow((sin(pos * 360) + 1) / 2, sharpness);

// Square/terraced wave - stepped levels
function square_wave(pos) =
    let(
        t = pos % 1,
        steps = 4,
        step_pos = floor(t * steps * 2) / (steps * 2)
    )
    step_pos < 0.5 ? step_pos * 2 : 2 - step_pos * 2;

// ============================================
// Center Handling
// ============================================
function center_height(r) =
    let(
        center_r = ring_width * center_size,
        t = r / center_r  // 0 at center, 1 at edge of center zone
    )
    center_style == "peak" ? ripple_height :
    center_style == "valley" ? 0 :
    center_style == "flat" ? ripple_height * 0.5 :
    center_style == "dome" ? ripple_height * (1 - t * t * 0.5) :
    center_style == "point" ? ripple_height * (1 - t * 0.3) :
    ripple_height;

function in_center_zone(r) = r < ring_width * center_size;

// ============================================
// Edge Handling
// ============================================
function edge_factor(r) =
    let(
        edge_start = diameter / 2 - ring_width,
        edge_t = (r - edge_start) / ring_width
    )
    r < edge_start ? 1.0 :
    edge_style == "fade" ? 1 - edge_t :
    edge_style == "wall" ? 1.0 :
    1.0;

// ============================================
// Main Height Function
// ============================================
function get_height(r) =
    let(
        // Position in terms of ring count
        ring_pos = r / ring_width,

        // Get base wave value
        raw_wave = wave_value(ring_pos),

        // Apply inversion if needed
        wave = invert_pattern ? 1 - raw_wave : raw_wave,

        // Apply edge fade
        edge = edge_factor(r),

        // Calculate height
        h = in_center_zone(r) ?
            center_height(r) :
            wave * ripple_height * edge
    )
    h;

// ============================================
// Profile Generation
// ============================================
module stamp_profile_2d() {
    step = 0.2;
    radius = diameter / 2;

    // Build the profile points
    profile_points = [
        for (x = [0 : step : radius])
            [x, get_height(x) + base_thickness]
    ];

    // Add edge handling
    edge_points =
        edge_style == "wall" ? [
            [radius, wall_height + base_thickness],
            [radius, 0]
        ] : [
            [radius, base_thickness],
            [radius, 0]
        ];

    // Complete polygon
    all_points = concat(
        [[0, 0]],           // Origin
        profile_points,      // The ripple profile
        edge_points,         // Edge finish
        []
    );

    polygon(all_points);
}

// ============================================
// Rim Module
// ============================================
module rim() {
    rim_outer = diameter / 2 + rim_width;
    rim_inner = diameter / 2 - 0.1;
    rim_total_height = ripple_height + base_thickness + rim_height;

    difference() {
        cylinder(h = rim_total_height, r = rim_outer);
        translate([0, 0, -0.1])
            cylinder(h = rim_total_height + 0.2, r = rim_inner);
        // Taper the inside
        translate([0, 0, base_thickness])
            cylinder(h = rim_total_height, r1 = rim_inner, r2 = rim_outer - rim_width/2);
    }
}

// ============================================
// Grip Texture Modules
// ============================================
module grip_rings() {
    grip_depth = 0.6;
    grip_spacing = 3;

    for (r = [grip_spacing : grip_spacing : diameter/2 - 2]) {
        difference() {
            cylinder(h = base_thickness, r = r + 0.4);
            translate([0, 0, -0.1])
                cylinder(h = base_thickness + 0.2, r = r);
            translate([0, 0, base_thickness - grip_depth])
                cylinder(h = grip_depth + 0.1, r = r + 0.5);
        }
    }
}

module grip_grid() {
    grip_depth = 0.5;
    grip_spacing = 4;
    grip_width = 0.8;

    intersection() {
        cylinder(h = base_thickness, r = diameter/2 - 1);
        union() {
            // X lines
            for (y = [-diameter/2 : grip_spacing : diameter/2]) {
                translate([-diameter/2, y - grip_width/2, base_thickness - grip_depth])
                    cube([diameter, grip_width, grip_depth + 0.1]);
            }
            // Y lines
            for (x = [-diameter/2 : grip_spacing : diameter/2]) {
                translate([x - grip_width/2, -diameter/2, base_thickness - grip_depth])
                    cube([grip_width, diameter, grip_depth + 0.1]);
            }
        }
    }
}

module grip_knurl() {
    grip_depth = 0.5;
    grip_spacing = 2.5;

    intersection() {
        cylinder(h = base_thickness, r = diameter/2 - 1);
        union() {
            // Diagonal lines one way
            for (i = [-20 : 1 : 20]) {
                translate([0, 0, base_thickness - grip_depth])
                rotate([0, 0, 45])
                translate([i * grip_spacing, -diameter, 0])
                    cube([0.6, diameter * 2, grip_depth + 0.1]);
            }
            // Diagonal lines other way
            for (i = [-20 : 1 : 20]) {
                translate([0, 0, base_thickness - grip_depth])
                rotate([0, 0, -45])
                translate([i * grip_spacing, -diameter, 0])
                    cube([0.6, diameter * 2, grip_depth + 0.1]);
            }
        }
    }
}

// ============================================
// Main Stamp Module
// ============================================
module zen_stamp() {
    union() {
        // Main stamp body
        rotate_extrude(convexity = 10)
            stamp_profile_2d();

        // Optional rim
        if (add_rim) {
            rim();
        }
    }
}

module zen_stamp_with_grip() {
    difference() {
        zen_stamp();

        // Cut grip pattern into back (top when printing)
        if (add_grip) {
            translate([0, 0, 0])
            mirror([0, 0, 1])
            translate([0, 0, -base_thickness])
            if (grip_pattern == "rings") {
                // Rings are additive, handled differently
            } else if (grip_pattern == "grid") {
                grip_grid();
            } else if (grip_pattern == "knurl") {
                grip_knurl();
            }
        }
    }

    // Add grip rings (they're raised, not cut)
    if (add_grip && grip_pattern == "rings") {
        color("gray") grip_rings();
    }
}

// ============================================
// Render
// ============================================
zen_stamp_with_grip();

// ============================================
// Info Output
// ============================================
echo("=== Zen Garden Stamp ===");
echo(str("Diameter: ", diameter, " mm"));
echo(str("Rings: ", rings));
echo(str("Ring width: ", ring_width, " mm"));
echo(str("Ripple height: ", ripple_height, " mm"));
echo(str("Total height: ", total_height, " mm"));
echo(str("Wave type: ", wave_type));
echo(str("Center style: ", center_style));
echo("========================");
echo("Print with ripple side DOWN on build plate");
echo("Recommended layer height: 0.12-0.2mm");
