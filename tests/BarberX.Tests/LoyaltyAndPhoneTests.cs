using BarberX.Application.Services;
using BarberX.Infrastructure.Services;

namespace BarberX.Tests;

public class LoyaltyAndPhoneTests
{
    [Theory]
    [InlineData(0, false, false)]
    [InlineData(8, false, false)]
    [InlineData(9, false, true)]    // 9 completed visits -> the 10th booking is free
    [InlineData(9, true, false)]    // ...but only one free booking at a time
    [InlineData(10, false, false)]
    [InlineData(19, false, true)]
    public void Every_tenth_visit_is_free(int completed, bool hasActiveReward, bool expected) =>
        Assert.Equal(expected, Loyalty.IsDue(completed, hasActiveReward));

    [Theory]
    [InlineData("0791234567", "+962791234567")]
    [InlineData("079 123 4567", "+962791234567")]
    [InlineData("00962791234567", "+962791234567")]
    [InlineData("+962791234567", "+962791234567")]
    public void Local_numbers_become_international(string input, string expected) =>
        Assert.Equal(expected, TwilioMessenger.Normalize(input, "+962"));

    [Fact]
    public void Empty_phone_is_ignored() => Assert.Null(TwilioMessenger.Normalize("  ", "+962"));
}
