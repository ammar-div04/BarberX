namespace BarberX.Application.Services;

public enum SlotState { Free, Taken, Break, Mine }

/// <summary>A blocked range inside one day, in minutes from midnight. End is exclusive.</summary>
public readonly record struct Block(int Start, int End, SlotState State);

public readonly record struct SlotResult(int Minute, SlotState State)
{
    public string Time => $"{Minute / 60:00}:{Minute % 60:00}";
}

/// <summary>
/// The heart of the booking system, kept as a pure function so it is easy to unit test.
/// A start time is offered only if the WHOLE service (start .. start + duration) fits inside
/// opening hours and does not overlap any break or existing booking.
/// </summary>
public static class SlotCalculator
{
    public static List<SlotResult> Compute(int open, int close, IEnumerable<Block> blocks, int duration, int step, int? notBefore)
    {
        if (duration <= 0) throw new ArgumentOutOfRangeException(nameof(duration));
        if (step <= 0) throw new ArgumentOutOfRangeException(nameof(step));

        var list = blocks as IList<Block> ?? blocks.ToList();
        var result = new List<SlotResult>();

        for (var m = open; m + duration <= close; m += step)
        {
            if (notBefore is int nb && m < nb) continue;

            SlotState? state = null;
            foreach (var b in list)
            {
                var overlaps = m < b.End && m + duration > b.Start;
                if (!overlaps) continue;
                if (b.State == SlotState.Mine) { state = SlotState.Mine; break; }
                state ??= b.State;
            }
            result.Add(new SlotResult(m, state ?? SlotState.Free));
        }
        return result;
    }
}
