//! Where the mini player goes, in physical pixels.

/// px left on screen past an edge
const GRIP: i32 = 72;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Area {
    pub x: i32,
    pub y: i32,
    pub width: i32,
    pub height: i32,
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Screen {
    pub bounds: Area,
    /// without the taskbar
    pub work: Area,
    pub scale: f64,
}

impl Area {
    pub fn sized(x: i32, y: i32, size: (f64, f64), scale: f64) -> Self {
        Self { x, y, width: (size.0 * scale).round() as i32, height: (size.1 * scale).round() as i32 }
    }

    pub fn right(&self) -> i32 {
        self.x + self.width
    }

    pub fn bottom(&self) -> i32 {
        self.y + self.height
    }

    fn overlap(&self, other: &Self) -> i64 {
        let width = self.right().min(other.right()) - self.x.max(other.x);
        let height = self.bottom().min(other.bottom()) - self.y.max(other.y);
        i64::from(width.max(0)) * i64::from(height.max(0))
    }
}

/// largest overlap wins, size is logical
pub fn best_screen(x: i32, y: i32, size: (f64, f64), screens: &[Screen]) -> Option<Screen> {
    screens
        .iter()
        .map(|screen| (Area::sized(x, y, size, screen.scale).overlap(&screen.bounds), *screen))
        .filter(|(overlap, _)| *overlap > 0)
        .max_by_key(|(overlap, _)| *overlap)
        .map(|(_, screen)| screen)
}

pub fn reachable(window: Area, bounds: Area) -> (i32, i32) {
    let axis = |start: i32, size: i32, low: i32, high: i32| {
        let grip = GRIP.min(size);
        start.min(high - grip).max(low - size + grip)
    };
    (
        axis(window.x, window.width, bounds.x, bounds.right()),
        axis(window.y, window.height, bounds.y, bounds.bottom()),
    )
}

pub fn inside(window: Area, work: Area) -> (i32, i32) {
    (
        contain(window.x, window.width, work.x, work.right()),
        contain(window.y, window.height, work.y, work.bottom()),
    )
}

/// the closer edges stay put
pub fn resized(old: Area, new: Area, work: Area) -> (i32, i32) {
    let axis = |start: i32, old: i32, new: i32, low: i32, high: i32| {
        let (before, after) = (start - low, high - start - old);
        let moved = if after < before { start + old - new } else { start };
        if before >= 0 && after >= 0 { contain(moved, new, low, high) } else { moved }
    };
    (
        axis(old.x, old.width, new.width, work.x, work.right()),
        axis(old.y, old.height, new.height, work.y, work.bottom()),
    )
}

/// y for the open list, moves up if it has to
pub fn lifted(window: Area, work: Area) -> i32 {
    if window.bottom() > work.bottom() {
        window.y.min((work.bottom() - window.height).max(work.y))
    } else {
        window.y
    }
}

pub fn snapped(window: Area, work: Area, distance: i32) -> (i32, i32) {
    let axis = |start: i32, size: i32, low: i32, high: i32| {
        let far = high - size;
        let (near_low, near_high) = ((start - low).abs(), (start - far).abs());
        if near_low.min(near_high) > distance {
            start
        } else if near_low <= near_high {
            low
        } else {
            far
        }
    };
    (
        axis(window.x, window.width, work.x, work.right()),
        axis(window.y, window.height, work.y, work.bottom()),
    )
}

fn contain(start: i32, size: i32, low: i32, high: i32) -> i32 {
    start.min(high - size).max(low)
}

#[cfg(test)]
mod tests {
    use super::*;

    const CARD: (f64, f64) = (380.0, 132.0);

    fn screen(x: i32, scale: f64) -> Screen {
        let bounds = Area { x, y: 0, width: 1920, height: 1080 };
        Screen { bounds, work: Area { height: 1040, ..bounds }, scale }
    }

    #[test]
    fn the_screen_with_most_of_the_player_wins() {
        let screens = [screen(0, 1.0), screen(1920, 1.0)];
        let at = |x| best_screen(x, 500, CARD, &screens).map(|screen| screen.bounds.x);
        assert_eq!(at(3000), Some(1920));
        assert_eq!(at(1900), Some(1920));
        assert_eq!(at(1600), Some(0));
        assert_eq!(at(9000), None);
    }

    #[test]
    fn a_resized_player_keeps_its_corner() {
        let work = screen(0, 1.0).work;
        let old = Area { x: 1540, y: 908, width: 380, height: 132 };
        assert_eq!(resized(old, Area { width: 256, height: 256, ..old }, work), (1664, 784));
        let old = Area { x: 0, y: 0, ..old };
        assert_eq!(resized(old, Area { width: 256, height: 256, ..old }, work), (0, 0));
        let middle = Area { x: 700, y: 400, ..old };
        assert_eq!(resized(middle, middle, work), (700, 400));
    }

    #[test]
    fn a_list_opens_upwards_only_without_room_below() {
        let work = screen(0, 1.0).work;
        let open = Area { x: 0, y: 908, width: 380, height: 396 };
        assert_eq!(lifted(open, work), 644);
        assert_eq!(lifted(Area { y: 300, ..open }, work), 300);
    }

    #[test]
    fn snapping_needs_to_be_close() {
        let work = screen(0, 1.0).work;
        let window = Area { x: 1532, y: 20, width: 380, height: 132 };
        assert_eq!(snapped(window, work, 12), (1540, 20));
        assert_eq!(snapped(Area { x: -7, y: 912, ..window }, work, 12), (0, 908));
    }

    #[test]
    fn a_saved_place_stays_reachable() {
        let screen = screen(0, 1.0);
        let window = Area { x: 1900, y: -130, width: 380, height: 132 };
        assert_eq!(reachable(window, screen.bounds), (1848, -60));
        assert_eq!(inside(window, screen.work), (1540, 0));
    }
}
