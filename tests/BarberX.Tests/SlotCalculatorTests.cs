using BarberX.Application.Services;
using BarberX.Infrastructure.Services;

namespace BarberX.Tests;

public class SlotCalculatorTests
{
    private const int TenAm = 600, Noon = 720;

    [Fact]
    public void Free_day_offers_every_step()
    {
        var slots = SlotCalculator.Compute(TenAm, Noon, [], duration: 30, step: 30, notBefore: null);
        Assert.Equal(new[] { "10:00", "10:30", "11:00", "11:30" }, slots.Select(s => s.Time));
        Assert.All(slots, s => Assert.Equal(SlotState.Free, s.State));
    }

    [Fact]
    public void Service_must_finish_before_closing()
    {
        var slots = SlotCalculator.Compute(TenAm, Noon, [], duration: 45, step: 30, notBefore: null);
        Assert.Equal(new[] { "10:00", "10:30", "11:00" }, slots.Select(s => s.Time)); // 11:30 + 45 min > 12:00
    }

    [Fact]
    public void Existing_booking_blocks_every_overlapping_start()
    {
        // booked 10:30 - 11:15
        var slots = SlotCalculator.Compute(TenAm, Noon, [new Block(630, 675, SlotState.Taken)], 30, 30, null);
        Assert.Equal(SlotState.Free, slots.Single(s => s.Time == "10:00").State);   // ends exactly at 10:30
        Assert.Equal(SlotState.Taken, slots.Single(s => s.Time == "10:30").State);
        Assert.Equal(SlotState.Taken, slots.Single(s => s.Time == "11:00").State);  // 11:00 < 11:15
        Assert.Equal(SlotState.Free, slots.Single(s => s.Time == "11:30").State);
    }

    [Fact]
    public void Long_service_cannot_jump_over_a_booking()
    {
        // booked 11:00 - 11:30, service is 60 minutes
        var slots = SlotCalculator.Compute(TenAm, Noon, [new Block(660, 690, SlotState.Taken)], 60, 30, null);
        Assert.Equal(SlotState.Free, slots.Single(s => s.Time == "10:00").State);
        Assert.Equal(SlotState.Taken, slots.Single(s => s.Time == "10:30").State);
    }

    [Fact]
    public void Break_is_reported_as_break()
    {
        var slots = SlotCalculator.Compute(TenAm, Noon, [new Block(660, 720, SlotState.Break)], 30, 30, null);
        Assert.Equal(SlotState.Break, slots.Single(s => s.Time == "11:00").State);
    }

    [Fact]
    public void Own_booking_wins_over_other_blocks()
    {
        Block[] blocks = [new Block(600, 630, SlotState.Taken), new Block(600, 630, SlotState.Mine)];
        var slots = SlotCalculator.Compute(TenAm, Noon, blocks, 30, 30, null);
        Assert.Equal(SlotState.Mine, slots.First().State);
    }

    [Fact]
    public void Past_times_today_are_hidden()
    {
        var slots = SlotCalculator.Compute(TenAm, Noon, [], 30, 30, notBefore: 640);
        Assert.Equal(new[] { "11:00", "11:30" }, slots.Select(s => s.Time));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-15)]
    public void Invalid_duration_throws(int duration) =>
        Assert.Throws<ArgumentOutOfRangeException>(() => SlotCalculator.Compute(TenAm, Noon, [], duration, 30, null));
}
