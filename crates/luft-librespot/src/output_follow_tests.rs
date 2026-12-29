use std::{cell::RefCell, rc::Rc};

use super::*;

#[derive(Default)]
struct World {
    default: Option<&'static str>,
    refused: Option<&'static str>,
    opened: Vec<&'static str>,
    // dies once this many packets are queued
    dies_at: Option<usize>,
    lost: bool,
    heard: Vec<f64>,
}

struct FakeOutput {
    world: Rc<RefCell<World>>,
    queued: VecDeque<Vec<f64>>,
}

impl Sink for FakeOutput {
    fn stop(&mut self) -> SinkResult<()> {
        self.world.borrow_mut().heard.extend(self.queued.drain(..).flatten());
        Ok(())
    }

    fn cut(&mut self) -> SinkResult<()> {
        self.queued.clear();
        Ok(())
    }

    fn pause_softly(&mut self) -> SinkResult<()> {
        Ok(())
    }

    fn write(&mut self, packet: AudioPacket, _: &mut Converter) -> SinkResult<()> {
        self.queued.push_back(packet.samples().unwrap().to_vec());
        let mut world = self.world.borrow_mut();
        if world.dies_at.is_some_and(|limit| self.queued.len() >= limit) {
            world.lost = true;
        } else if self.queued.len() > 3 {
            world.heard.extend(self.queued.pop_front().unwrap());
        }
        Ok(())
    }
}

impl Output for FakeOutput {
    fn is_lost(&self) -> bool {
        self.world.borrow().lost
    }

    fn hand_over(&mut self) -> VecDeque<Vec<f64>> {
        std::mem::take(&mut self.queued)
    }

    fn waiting(&mut self) -> Duration {
        Duration::from_millis(self.queued.len() as u64)
    }
}

struct FakeOutputs(Rc<RefCell<World>>);

impl Outputs for FakeOutputs {
    type Device = &'static str;
    type Output = FakeOutput;

    fn next(&self, current: Option<&&'static str>) -> Option<&'static str> {
        self.0.borrow().default.filter(|name| Some(name) != current)
    }

    fn open(&self, device: &&'static str) -> Result<FakeOutput, String> {
        let mut world = self.0.borrow_mut();
        if world.refused == Some(*device) {
            return Err("busy".into());
        }
        world.opened.push(*device);
        world.lost = false;
        Ok(FakeOutput { world: Rc::clone(&self.0), queued: VecDeque::new() })
    }
}

fn sink(default: Option<&'static str>) -> (FollowingSink<FakeOutputs>, Rc<RefCell<World>>) {
    let world = Rc::new(RefCell::new(World { default, ..World::default() }));
    let mut sink = FollowingSink::new(FakeOutputs(Rc::clone(&world)));
    sink.check_every = Duration::ZERO;
    sink.reopen_pause = Duration::ZERO;
    (sink, world)
}

fn play(sink: &mut FollowingSink<FakeOutputs>, range: std::ops::Range<u32>) -> SinkResult<()> {
    let mut converter = Converter::new(None);
    range.into_iter().try_for_each(|value| sink.write(AudioPacket::Samples(vec![f64::from(value)]), &mut converter))
}

fn counted(to: u32) -> Vec<f64> {
    (0..to).map(f64::from).collect()
}

#[test]
fn without_a_device_play_fails_until_one_shows_up() {
    let (mut sink, world) = sink(None);
    assert!(matches!(sink.start(), Err(SinkError::NotConnected(_))));
    assert!(sink.pause_softly().is_ok() && sink.cut().is_ok() && sink.stop().is_ok());
    world.borrow_mut().default = Some("headphones");
    sink.start().unwrap();
    play(&mut sink, 0..5).unwrap();
    sink.stop().unwrap();
    assert_eq!(world.borrow().heard, counted(5));
}

#[test]
fn a_steady_device_is_opened_once() {
    let (mut sink, world) = sink(Some("speakers"));
    sink.start().unwrap();
    play(&mut sink, 0..50).unwrap();
    sink.pause_softly().unwrap();
    sink.start().unwrap();
    play(&mut sink, 50..60).unwrap();
    assert_eq!(world.borrow().opened, ["speakers"]);
    assert!(sink.take_move().is_none());
}

#[test]
fn a_new_default_takes_over_without_a_jump() {
    let (mut sink, world) = sink(Some("speakers"));
    sink.start().unwrap();
    play(&mut sink, 0..10).unwrap();
    world.borrow_mut().default = Some("headphones");
    play(&mut sink, 10..20).unwrap();
    assert!(sink.take_move().is_some() && sink.take_move().is_none());
    sink.stop().unwrap();
    assert_eq!(world.borrow().opened, ["speakers", "headphones"]);
    assert_eq!(world.borrow().heard, counted(20));
}

#[test]
fn a_refused_device_leaves_the_old_one_playing() {
    let (mut sink, world) = sink(Some("speakers"));
    sink.start().unwrap();
    {
        let mut world = world.borrow_mut();
        world.default = Some("headphones");
        world.refused = Some("headphones");
    }
    play(&mut sink, 0..10).unwrap();
    sink.stop().unwrap();
    assert_eq!(world.borrow().opened, ["speakers"]);
    assert_eq!(world.borrow().heard, counted(10));
}

#[test]
fn a_vanished_device_hands_its_queue_to_the_next() {
    let (mut sink, world) = sink(Some("headphones"));
    sink.start().unwrap();
    play(&mut sink, 0..10).unwrap();
    {
        let mut world = world.borrow_mut();
        world.lost = true;
        world.default = Some("speakers");
    }
    play(&mut sink, 10..20).unwrap();
    sink.stop().unwrap();
    assert_eq!(world.borrow().opened, ["headphones", "speakers"]);
    assert_eq!(world.borrow().heard, counted(20));
}

#[test]
fn losing_the_last_device_gives_up_and_goes_on_where_it_stopped() {
    let (mut sink, world) = sink(Some("headphones"));
    sink.start().unwrap();
    play(&mut sink, 0..10).unwrap();
    {
        let mut world = world.borrow_mut();
        world.lost = true;
        world.default = None;
    }
    assert!(matches!(play(&mut sink, 10..11), Err(SinkError::NotConnected(_))));
    sink.pause_softly().unwrap();
    assert!(sink.start().is_err());
    world.borrow_mut().default = Some("headphones");
    sink.start().unwrap();
    play(&mut sink, 11..15).unwrap();
    sink.stop().unwrap();
    assert_eq!(world.borrow().heard, counted(15));
}

#[test]
fn a_device_that_dies_right_away_is_given_up() {
    let (mut sink, world) = sink(Some("broken"));
    world.borrow_mut().dies_at = Some(1);
    sink.start().unwrap();
    assert!(matches!(play(&mut sink, 0..1), Err(SinkError::NotConnected(_))));
    assert_eq!(world.borrow().opened.len(), REOPEN_TRIES as usize);
}

#[test]
fn a_skip_drops_what_waited_for_a_device() {
    let (mut sink, world) = sink(None);
    assert!(play(&mut sink, 0..1).is_err());
    sink.cut().unwrap();
    world.borrow_mut().default = Some("speakers");
    sink.start().unwrap();
    play(&mut sink, 7..8).unwrap();
    sink.stop().unwrap();
    assert_eq!(world.borrow().heard, [7.0]);
}
