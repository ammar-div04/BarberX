/* =====================================================================
   BARBERX — SQL Server database script
   ---------------------------------------------------------------------
   Matches the Entity Framework model in src/BarberX.Api exactly.
   Two ways to get the database:
     A) (easiest) just run the API: it creates BarberXDb and seeds a
        rich demo automatically (EF Core EnsureCreated + DbSeeder).
     B) run THIS script in SSMS / Azure Data Studio / sqlcmd. It creates
        the schema, constraints, indexes, views, stored procedures and a
        compact seed. The API then detects the tables and uses them.
   All demo accounts: password  Barber123!
   ===================================================================== */
SET NOCOUNT ON;
GO
-- Run once on an empty server. To start over:  DROP DATABASE BarberXDb;
IF DB_ID(N'BarberXDb') IS NULL CREATE DATABASE BarberXDb;
GO
USE BarberXDb;
GO

/* ------------------------------ TABLES ------------------------------ */
CREATE TABLE dbo.Users (
    Id                 INT IDENTITY(1,1) CONSTRAINT PK_Users PRIMARY KEY,
    FullName           NVARCHAR(100) NOT NULL,
    Email              NVARCHAR(160) NOT NULL,
    PasswordHash       NVARCHAR(MAX) NOT NULL,          -- ASP.NET Core PasswordHasher (PBKDF2-SHA512, 100k iterations, salted)
    Phone              NVARCHAR(20)  NULL,
    Role               INT NOT NULL CONSTRAINT DF_Users_Role DEFAULT (0),   -- 0 Customer, 1 Barber, 2 Admin, 3 SalonOwner
    PreferredLanguage  NVARCHAR(2)   NOT NULL CONSTRAINT DF_Users_Lang DEFAULT (N'ar'),
    CreatedAt          DATETIME2 NOT NULL,
    CONSTRAINT CK_Users_Role CHECK (Role BETWEEN 0 AND 3)
);
CREATE UNIQUE INDEX IX_Users_Email ON dbo.Users(Email);

CREATE TABLE dbo.Salons (
    Id         INT IDENTITY(1,1) CONSTRAINT PK_Salons PRIMARY KEY,
    NameAr     NVARCHAR(100) NOT NULL,
    NameEn     NVARCHAR(100) NOT NULL,
    CityAr     NVARCHAR(60)  NOT NULL,
    CityEn     NVARCHAR(60)  NOT NULL,
    AddressAr  NVARCHAR(200) NULL,
    AddressEn  NVARCHAR(200) NULL,
    Phone      NVARCHAR(20)  NULL,
    FoundedYear INT NULL,     -- year the salon opened
    OwnerId    INT NULL CONSTRAINT FK_Salons_Users_OwnerId REFERENCES dbo.Users(Id) ON DELETE SET NULL,
    IsActive   BIT NOT NULL,
    CreatedAt  DATETIME2 NOT NULL
);
CREATE INDEX IX_Salons_OwnerId ON dbo.Salons(OwnerId);

CREATE TABLE dbo.Services (
    Id               INT IDENTITY(1,1) CONSTRAINT PK_Services PRIMARY KEY,
    NameAr           NVARCHAR(80)  NOT NULL,
    NameEn           NVARCHAR(80)  NOT NULL,
    DescriptionAr    NVARCHAR(300) NULL,
    DescriptionEn    NVARCHAR(300) NULL,
    DurationMinutes  INT NOT NULL,
    Price            DECIMAL(8,2) NOT NULL,
    Icon             NVARCHAR(20) NOT NULL,
    IsActive         BIT NOT NULL,
    SortOrder        INT NOT NULL,
    CONSTRAINT CK_Service_Duration CHECK ([DurationMinutes] BETWEEN 5 AND 240)
);

CREATE TABLE dbo.Barbers (
    Id               INT IDENTITY(1,1) CONSTRAINT PK_Barbers PRIMARY KEY,
    UserId           INT NULL CONSTRAINT FK_Barbers_Users_UserId REFERENCES dbo.Users(Id),
    SalonId          INT NULL CONSTRAINT FK_Barbers_Salons_SalonId REFERENCES dbo.Salons(Id) ON DELETE SET NULL,
    NameAr           NVARCHAR(80)  NOT NULL,
    NameEn           NVARCHAR(80)  NOT NULL,
    SpecialtyAr      NVARCHAR(120) NOT NULL,
    SpecialtyEn      NVARCHAR(120) NOT NULL,
    BioAr            NVARCHAR(400) NULL,
    BioEn            NVARCHAR(400) NULL,
    YearsExperience  INT NOT NULL,
    AvatarColor      NVARCHAR(9)   NOT NULL,
    HairStyle        INT NOT NULL,
    PhotoUrl         NVARCHAR(200) NULL,
    IsActive         BIT NOT NULL
);
CREATE UNIQUE INDEX IX_Barbers_UserId ON dbo.Barbers(UserId) WHERE [UserId] IS NOT NULL;
CREATE INDEX IX_Barbers_SalonId ON dbo.Barbers(SalonId);

CREATE TABLE dbo.BarberServices (   -- which services each barber offers (many-to-many)
    BarberId   INT NOT NULL CONSTRAINT FK_BarberServices_Barbers_BarberId REFERENCES dbo.Barbers(Id) ON DELETE CASCADE,
    ServiceId  INT NOT NULL CONSTRAINT FK_BarberServices_Services_ServiceId REFERENCES dbo.Services(Id) ON DELETE CASCADE,
    CONSTRAINT PK_BarberServices PRIMARY KEY (BarberId, ServiceId)
);
CREATE INDEX IX_BarberServices_ServiceId ON dbo.BarberServices(ServiceId);

CREATE TABLE dbo.WorkingHours (     -- one row per working day; a missing day = day off
    Id          INT IDENTITY(1,1) CONSTRAINT PK_WorkingHours PRIMARY KEY,
    BarberId    INT NOT NULL CONSTRAINT FK_WorkingHours_Barbers_BarberId REFERENCES dbo.Barbers(Id) ON DELETE CASCADE,
    DayOfWeek   INT NOT NULL,        -- 0 Sunday .. 6 Saturday
    OpenTime    TIME NOT NULL,
    CloseTime   TIME NOT NULL,
    BreakStart  TIME NULL,
    BreakEnd    TIME NULL,
    CONSTRAINT CK_WorkingHour_Range CHECK ([CloseTime] > [OpenTime])
);
CREATE UNIQUE INDEX IX_WorkingHours_BarberId_DayOfWeek ON dbo.WorkingHours(BarberId, DayOfWeek);

CREATE TABLE dbo.TimeOffs (
    Id        INT IDENTITY(1,1) CONSTRAINT PK_TimeOffs PRIMARY KEY,
    BarberId  INT NOT NULL CONSTRAINT FK_TimeOffs_Barbers_BarberId REFERENCES dbo.Barbers(Id) ON DELETE CASCADE,
    [Date]    DATE NOT NULL,
    Reason    NVARCHAR(200) NULL
);
CREATE UNIQUE INDEX IX_TimeOffs_BarberId_Date ON dbo.TimeOffs(BarberId, [Date]);

CREATE TABLE dbo.Appointments (
    Id                 INT IDENTITY(1,1) CONSTRAINT PK_Appointments PRIMARY KEY,
    CustomerId         INT NOT NULL CONSTRAINT FK_Appointments_Users_CustomerId REFERENCES dbo.Users(Id),
    BarberId           INT NOT NULL CONSTRAINT FK_Appointments_Barbers_BarberId REFERENCES dbo.Barbers(Id),
    ServiceId          INT NOT NULL CONSTRAINT FK_Appointments_Services_ServiceId REFERENCES dbo.Services(Id),
    StartsAt           DATETIME2 NOT NULL,   -- shop local time (Asia/Amman)
    EndsAt             DATETIME2 NOT NULL,
    Price              DECIMAL(8,2) NOT NULL,
    Status             INT NOT NULL,         -- 0 Confirmed, 1 Completed, 2 Cancelled, 3 NoShow, 4 Pending, 5 Declined
    Notes              NVARCHAR(300) NULL,
    ReminderSent       BIT NOT NULL,
    SuggestedStartsAt  DATETIME2 NULL,       -- another time proposed by the barber
    ResponseNote       NVARCHAR(300) NULL,   -- the barber's reply
    IsReward           BIT NOT NULL CONSTRAINT DF_Appointments_IsReward DEFAULT (0),   -- loyalty: every 10th visit is free (Price = 0)
    CreatedAt          DATETIME2 NOT NULL,
    CancelledAt        DATETIME2 NULL,
    RowVersion         ROWVERSION NULL,
    CONSTRAINT CK_Appointment_Range CHECK ([EndsAt] > [StartsAt])
);
-- no double booking: one ACTIVE appointment per barber per start time (Cancelled / Declined free the slot)
CREATE UNIQUE INDEX IX_Appointments_BarberId_StartsAt ON dbo.Appointments(BarberId, StartsAt) WHERE [Status] <> 2 AND [Status] <> 5;
CREATE INDEX IX_Appointments_CustomerId_StartsAt ON dbo.Appointments(CustomerId, StartsAt);
CREATE INDEX IX_Appointments_ServiceId ON dbo.Appointments(ServiceId);

CREATE TABLE dbo.Reviews (
    Id             INT IDENTITY(1,1) CONSTRAINT PK_Reviews PRIMARY KEY,
    AppointmentId  INT NOT NULL CONSTRAINT FK_Reviews_Appointments_AppointmentId REFERENCES dbo.Appointments(Id) ON DELETE CASCADE,
    Rating         INT NOT NULL,
    Comment        NVARCHAR(500) NULL,
    CreatedAt      DATETIME2 NOT NULL,
    CONSTRAINT CK_Review_Rating CHECK ([Rating] BETWEEN 1 AND 5)
);
CREATE UNIQUE INDEX IX_Reviews_AppointmentId ON dbo.Reviews(AppointmentId);

CREATE TABLE dbo.FavoriteBarbers (
    UserId     INT NOT NULL CONSTRAINT FK_FavoriteBarbers_Users_UserId REFERENCES dbo.Users(Id) ON DELETE CASCADE,
    BarberId   INT NOT NULL CONSTRAINT FK_FavoriteBarbers_Barbers_BarberId REFERENCES dbo.Barbers(Id),
    CreatedAt  DATETIME2 NOT NULL,
    CONSTRAINT PK_FavoriteBarbers PRIMARY KEY (UserId, BarberId)
);
CREATE INDEX IX_FavoriteBarbers_BarberId ON dbo.FavoriteBarbers(BarberId);

CREATE TABLE dbo.Messages (         -- chat between the customer and the barber of one appointment
    Id             INT IDENTITY(1,1) CONSTRAINT PK_Messages PRIMARY KEY,
    AppointmentId  INT NOT NULL CONSTRAINT FK_Messages_Appointments_AppointmentId REFERENCES dbo.Appointments(Id) ON DELETE CASCADE,
    SenderId       INT NOT NULL CONSTRAINT FK_Messages_Users_SenderId REFERENCES dbo.Users(Id),
    Body           NVARCHAR(1000) NOT NULL,
    CreatedAt      DATETIME2 NOT NULL,
    IsRead         BIT NOT NULL
);
CREATE INDEX IX_Messages_AppointmentId_CreatedAt ON dbo.Messages(AppointmentId, CreatedAt);
CREATE INDEX IX_Messages_AppointmentId_IsRead ON dbo.Messages(AppointmentId, IsRead);
CREATE INDEX IX_Messages_SenderId ON dbo.Messages(SenderId);

CREATE TABLE dbo.BarberPhotos (     -- portfolio: pictures of the barber's work
    Id         INT IDENTITY(1,1) CONSTRAINT PK_BarberPhotos PRIMARY KEY,
    BarberId   INT NOT NULL CONSTRAINT FK_BarberPhotos_Barbers_BarberId REFERENCES dbo.Barbers(Id) ON DELETE CASCADE,
    Url        NVARCHAR(200) NOT NULL,
    Caption    NVARCHAR(120) NULL,
    CreatedAt  DATETIME2 NOT NULL
);
CREATE INDEX IX_BarberPhotos_BarberId ON dbo.BarberPhotos(BarberId);

CREATE TABLE dbo.WaitlistEntries (  -- "tell me when a time opens" for a barber on a given day
    Id          INT IDENTITY(1,1) CONSTRAINT PK_WaitlistEntries PRIMARY KEY,
    CustomerId  INT NOT NULL CONSTRAINT FK_WaitlistEntries_Users_CustomerId REFERENCES dbo.Users(Id) ON DELETE CASCADE,
    BarberId    INT NOT NULL CONSTRAINT FK_WaitlistEntries_Barbers_BarberId REFERENCES dbo.Barbers(Id) ON DELETE CASCADE,
    ServiceId   INT NOT NULL CONSTRAINT FK_WaitlistEntries_Services_ServiceId REFERENCES dbo.Services(Id),
    [Date]      DATE NOT NULL,
    CreatedAt   DATETIME2 NOT NULL,
    NotifiedAt  DATETIME2 NULL
);
CREATE INDEX IX_WaitlistEntries_BarberId_Date ON dbo.WaitlistEntries(BarberId, [Date]);
CREATE UNIQUE INDEX IX_WaitlistEntries_CustomerId_BarberId_Date ON dbo.WaitlistEntries(CustomerId, BarberId, [Date]);
CREATE INDEX IX_WaitlistEntries_ServiceId ON dbo.WaitlistEntries(ServiceId);

CREATE TABLE dbo.Notifications (
    Id         INT IDENTITY(1,1) CONSTRAINT PK_Notifications PRIMARY KEY,
    UserId     INT NOT NULL CONSTRAINT FK_Notifications_Users_UserId REFERENCES dbo.Users(Id) ON DELETE CASCADE,
    Type       INT NOT NULL,
    TitleAr    NVARCHAR(120) NOT NULL,
    TitleEn    NVARCHAR(120) NOT NULL,
    BodyAr     NVARCHAR(400) NOT NULL,
    BodyEn     NVARCHAR(400) NOT NULL,
    IsRead     BIT NOT NULL,
    CreatedAt  DATETIME2 NOT NULL
);
CREATE INDEX IX_Notifications_UserId_IsRead ON dbo.Notifications(UserId, IsRead);
GO

/* ------------------------------ VIEWS ------------------------------- */
CREATE OR ALTER VIEW dbo.vw_BarberRatings AS
SELECT b.Id AS BarberId, b.NameEn, b.NameAr, s.NameEn AS SalonEn, s.CityEn,
       CAST(ISNULL(AVG(CAST(r.Rating AS DECIMAL(4,2))), 0) AS DECIMAL(3,1)) AS Rating,
       COUNT(r.Id) AS ReviewsCount
FROM dbo.Barbers b
LEFT JOIN dbo.Salons s       ON s.Id = b.SalonId
LEFT JOIN dbo.Appointments a ON a.BarberId = b.Id
LEFT JOIN dbo.Reviews r      ON r.AppointmentId = a.Id
GROUP BY b.Id, b.NameEn, b.NameAr, s.NameEn, s.CityEn;
GO

CREATE OR ALTER VIEW dbo.vw_AppointmentDetails AS
SELECT a.Id, a.StartsAt, a.EndsAt, a.Price,
       CASE a.Status WHEN 0 THEN 'Confirmed' WHEN 1 THEN 'Completed' WHEN 2 THEN 'Cancelled'
                     WHEN 3 THEN 'NoShow' WHEN 4 THEN 'Pending' WHEN 5 THEN 'Declined' END AS StatusName,
       c.FullName AS Customer, c.Email AS CustomerEmail, b.NameEn AS Barber, sv.NameEn AS Service,
       sl.NameEn AS Salon, sl.CityEn AS City, a.Notes, a.ResponseNote
FROM dbo.Appointments a
JOIN dbo.Users c     ON c.Id = a.CustomerId
JOIN dbo.Barbers b   ON b.Id = a.BarberId
JOIN dbo.Services sv ON sv.Id = a.ServiceId
LEFT JOIN dbo.Salons sl ON sl.Id = b.SalonId;
GO

CREATE OR ALTER VIEW dbo.vw_SalonMonthlyRevenue AS
SELECT sl.Id AS SalonId, sl.NameEn AS Salon, YEAR(a.StartsAt) AS [Year], MONTH(a.StartsAt) AS [Month],
       COUNT(*) AS CompletedVisits, SUM(a.Price) AS Revenue
FROM dbo.Appointments a
JOIN dbo.Barbers b ON b.Id = a.BarberId
JOIN dbo.Salons sl ON sl.Id = b.SalonId
WHERE a.Status = 1
GROUP BY sl.Id, sl.NameEn, YEAR(a.StartsAt), MONTH(a.StartsAt);
GO

/* ------------------------- STORED PROCEDURES ------------------------ */
-- Free start times for one barber on one day (30-minute grid), same rules as the C# SlotCalculator.
CREATE OR ALTER PROCEDURE dbo.sp_GetFreeSlots
    @BarberId INT, @Date DATE, @DurationMinutes INT
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @dow INT = DATEPART(WEEKDAY, @Date) + @@DATEFIRST - 1;
    SET @dow = @dow % 7;                                  -- 0 = Sunday, independent of SET DATEFIRST
    DECLARE @open TIME, @close TIME, @bs TIME, @be TIME;
    SELECT @open = OpenTime, @close = CloseTime, @bs = BreakStart, @be = BreakEnd
    FROM dbo.WorkingHours WHERE BarberId = @BarberId AND DayOfWeek = @dow;
    IF @open IS NULL OR EXISTS (SELECT 1 FROM dbo.TimeOffs WHERE BarberId = @BarberId AND [Date] = @Date) RETURN;

    DECLARE @openAt DATETIME2 = DATEADD(MINUTE, DATEDIFF(MINUTE, CAST('00:00' AS TIME), @open), CAST(@Date AS DATETIME2));
    DECLARE @closeAt DATETIME2 = DATEADD(MINUTE, DATEDIFF(MINUTE, CAST('00:00' AS TIME), @close), CAST(@Date AS DATETIME2));

    ;WITH grid AS (
        SELECT @openAt AS StartsAt
        UNION ALL
        SELECT DATEADD(MINUTE, 30, StartsAt) FROM grid WHERE DATEADD(MINUTE, 30, StartsAt) < @closeAt
    )
    SELECT CONVERT(CHAR(5), g.StartsAt, 108) AS [Time]
    FROM grid g
    WHERE DATEADD(MINUTE, @DurationMinutes, g.StartsAt) <= @closeAt
      AND g.StartsAt > DATEADD(MINUTE, 20, SYSDATETIME())
      AND NOT (@bs IS NOT NULL AND CAST(g.StartsAt AS TIME) < @be AND CAST(DATEADD(MINUTE, @DurationMinutes, g.StartsAt) AS TIME) > @bs)
      AND NOT EXISTS (SELECT 1 FROM dbo.Appointments a
                      WHERE a.BarberId = @BarberId AND a.Status NOT IN (2, 5)
                        AND a.StartsAt < DATEADD(MINUTE, @DurationMinutes, g.StartsAt) AND a.EndsAt > g.StartsAt)
    OPTION (MAXRECURSION 200);
END
GO

-- Books a slot atomically. The SERIALIZABLE transaction + unique filtered index make double booking impossible.
CREATE OR ALTER PROCEDURE dbo.sp_BookAppointment
    @CustomerId INT, @BarberId INT, @ServiceId INT, @StartsAt DATETIME2, @Notes NVARCHAR(300) = NULL,
    @NewId INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @dur INT, @price DECIMAL(8,2);
    SELECT @dur = DurationMinutes, @price = Price FROM dbo.Services WHERE Id = @ServiceId AND IsActive = 1;
    IF @dur IS NULL THROW 50001, 'service_not_found', 1;
    IF NOT EXISTS (SELECT 1 FROM dbo.BarberServices WHERE BarberId = @BarberId AND ServiceId = @ServiceId)
        THROW 50002, 'service_not_offered', 1;

    SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;
    BEGIN TRAN;
        IF EXISTS (SELECT 1 FROM dbo.Appointments WITH (UPDLOCK, HOLDLOCK)
                   WHERE BarberId = @BarberId AND Status NOT IN (2, 5)
                     AND StartsAt < DATEADD(MINUTE, @dur, @StartsAt) AND EndsAt > @StartsAt)
        BEGIN ROLLBACK; THROW 50003, 'slot_taken', 1; END

        INSERT dbo.Appointments (CustomerId, BarberId, ServiceId, StartsAt, EndsAt, Price, Status, Notes, ReminderSent, CreatedAt)
        VALUES (@CustomerId, @BarberId, @ServiceId, @StartsAt, DATEADD(MINUTE, @dur, @StartsAt), @price, 4, @Notes, 0, SYSUTCDATETIME());
        SET @NewId = SCOPE_IDENTITY();

        INSERT dbo.Notifications (UserId, Type, TitleAr, TitleEn, BodyAr, BodyEn, IsRead, CreatedAt)
        SELECT b.UserId, 5, N'طلب حجز جديد', N'New booking request',
               CONVERT(NVARCHAR(16), @StartsAt, 120), CONVERT(NVARCHAR(16), @StartsAt, 120), 0, SYSUTCDATETIME()
        FROM dbo.Barbers b WHERE b.Id = @BarberId AND b.UserId IS NOT NULL;
    COMMIT;
END
GO

-- The barber answers a pending request: @Action = 'accept' | 'decline'
CREATE OR ALTER PROCEDURE dbo.sp_RespondToRequest
    @AppointmentId INT, @BarberId INT, @Action VARCHAR(10), @Note NVARCHAR(300) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.Appointments
       SET Status = CASE @Action WHEN 'accept' THEN 0 ELSE 5 END,
           ResponseNote = @Note,
           CancelledAt = CASE @Action WHEN 'accept' THEN NULL ELSE SYSUTCDATETIME() END
     WHERE Id = @AppointmentId AND BarberId = @BarberId AND Status = 4;
    IF @@ROWCOUNT = 0 THROW 50004, 'not_pending', 1;

    INSERT dbo.Notifications (UserId, Type, TitleAr, TitleEn, BodyAr, BodyEn, IsRead, CreatedAt)
    SELECT CustomerId, CASE @Action WHEN 'accept' THEN 6 ELSE 7 END,
           CASE @Action WHEN 'accept' THEN N'تم تأكيد موعدك' ELSE N'الحلاق اعتذر عن الموعد' END,
           CASE @Action WHEN 'accept' THEN N'Your booking was accepted' ELSE N'Your request was declined' END,
           ISNULL(@Note, N''), ISNULL(@Note, N''), 0, SYSUTCDATETIME()
    FROM dbo.Appointments WHERE Id = @AppointmentId;
END
GO

-- Numbers for a barber's dashboard.
CREATE OR ALTER PROCEDURE dbo.sp_BarberDashboard @BarberId INT
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @today DATE = CAST(SYSDATETIME() AS DATE);
    SELECT
        (SELECT COUNT(*) FROM dbo.Appointments WHERE BarberId = @BarberId AND CAST(StartsAt AS DATE) = @today AND Status NOT IN (2, 5)) AS TodayCount,
        (SELECT COUNT(*) FROM dbo.Appointments WHERE BarberId = @BarberId AND Status = 4 AND StartsAt > SYSDATETIME()) AS PendingCount,
        (SELECT ISNULL(SUM(Price), 0) FROM dbo.Appointments WHERE BarberId = @BarberId AND Status = 1
            AND StartsAt >= DATEFROMPARTS(YEAR(@today), MONTH(@today), 1)) AS RevenueThisMonth,
        (SELECT Rating FROM dbo.vw_BarberRatings WHERE BarberId = @BarberId) AS Rating;
END
GO

/* -------------------------------- SEED ------------------------------ */
SET IDENTITY_INSERT dbo.Users ON;
INSERT dbo.Users (Id, FullName, Email, PasswordHash, Phone, Role, PreferredLanguage, CreatedAt) VALUES
(1, N'BARBERX Admin', N'admin@barberx.demo', N'AQAAAAIAAYagAAAAECUz2Q0fSQvKNTHrn+uqC4vkH5vd2PVaE/LZTDwTzAgj6PzmGMB10JdOgl8CrIpSWw==', NULL, 2, N'en', SYSUTCDATETIME()),
(2, N'Sami Haddad', N'owner@barberx.demo', N'AQAAAAIAAYagAAAAELrajCVd6Qow9SdvellHDFmBCpEsHXfDackwNmk0LycGqHUTb+zTdLaE1M2cCCa8sg==', N'0791112233', 3, N'en', SYSUTCDATETIME()),
(3, N'Fadi Naser', N'owner2@barberx.demo', N'AQAAAAIAAYagAAAAENLGQMxpMNjDHwNNn2TsXPs27I3lpQ8x7PlGZNgv5U1jhnJswqzdvxAM8u12/jrthg==', N'0782223344', 3, N'en', SYSUTCDATETIME()),
(4, N'Rami Khoury', N'owner3@barberx.demo', N'AQAAAAIAAYagAAAAEPUKvFX/HaWFAQzHNFoVveuzpAnJb1WkZHbNQBGfea9nOJO9bgz34IK7OXoup6+vCQ==', N'0773334455', 3, N'en', SYSUTCDATETIME()),
(5, N'Demo Customer', N'customer@barberx.demo', N'AQAAAAIAAYagAAAAEOnel1/14VwTGAPAAladDa6kb+nZ99ozmrMJ3b/kkzauj2os65zQedrxMnsfWkw8GA==', N'0790000000', 0, N'en', SYSUTCDATETIME()),
(6, N'Ahmad Khaled', N'barber1@barberx.demo', N'AQAAAAIAAYagAAAAEDUUnx8NKbPQtdu89ThgdR3HpykLaWNWo7AmHjBPqzPCKrbTbB7XFEeM5zxtXdkWZA==', N'0795556677', 1, N'en', SYSUTCDATETIME()),
(7, N'Omar Naser', N'barber2@barberx.demo', N'AQAAAAIAAYagAAAAEMBte4HOAhEhN0JU60hZJfxCmRC5umn/0O5jAbdDUlNgAT0a5LGvEqV0+5iAeytgiQ==', N'0786667788', 1, N'en', SYSUTCDATETIME()),
(8, N'Laith Haddad', N'barber3@barberx.demo', N'AQAAAAIAAYagAAAAEGUEHV9RConCORLy1Z91u5Gtku4bQLT9vbjOAdkBa2g9sUanWfnSFV0vDQudzN17Nw==', N'0777778899', 1, N'en', SYSUTCDATETIME());
SET IDENTITY_INSERT dbo.Users OFF;

SET IDENTITY_INSERT dbo.Salons ON;
INSERT dbo.Salons (Id, NameAr, NameEn, CityAr, CityEn, AddressAr, AddressEn, Phone, FoundedYear, OwnerId, IsActive, CreatedAt) VALUES
(1, N'ذا برونز روم',   N'The Bronze Room',  N'عمّان', N'Amman', N'عبدون، شارع القاهرة 14',          N'Abdoun, Cairo St. 14',                    N'065001122', 2016, 2, 1, SYSUTCDATETIME()),
(2, N'جنتلمان ستوديو', N'Gentlemen Studio', N'إربد',  N'Irbid', N'شارع الجامعة، قرب جامعة اليرموك', N'University St., near Yarmouk University', N'027002233', 2019, 3, 1, SYSUTCDATETIME()),
(3, N'رويال كت',       N'Royal Cut',        N'عمّان', N'Amman', N'الصويفية، شارع الوكالات',         N'Sweifieh, Wakalat St.',                   N'065003344', 2021, 4, 1, SYSUTCDATETIME());
SET IDENTITY_INSERT dbo.Salons OFF;

SET IDENTITY_INSERT dbo.Services ON;
INSERT dbo.Services (Id, NameAr, NameEn, DescriptionAr, DescriptionEn, DurationMinutes, Price, Icon, IsActive, SortOrder) VALUES
(1, N'قصّة كلاسيكية',   N'Classic Haircut', N'استشارة، قص دقيق، غسيل وتصفيف',   N'Consultation, precision cut, wash and finish', 30, 10, N'scissors', 1, 1),
(2, N'تهذيب اللحية',    N'Beard Trim',      N'تحديد بالموس وتهذيب مع زيت اللحية', N'Shape-up, razor line and beard oil',           20,  7, N'beard',    1, 2),
(3, N'قص الشعر واللحية', N'Hair & Beard',    N'باقة العناية الكاملة',              N'The full grooming package',                    45, 15, N'combo',    1, 3),
(4, N'تدرّج سكين فيد',   N'Skin Fade',       N'تدرّج ناعم حتى البشرة بلمسة نهائية', N'Seamless skin fade with foil finish',          40, 12, N'fade',     1, 4),
(5, N'تصفيف الشعر',     N'Hair Styling',    N'سشوار وتصفيف للمناسبات',           N'Blow-dry and styling for events',              25,  8, N'style',    1, 5);
SET IDENTITY_INSERT dbo.Services OFF;

SET IDENTITY_INSERT dbo.Barbers ON;
INSERT dbo.Barbers (Id, UserId, SalonId, NameAr, NameEn, SpecialtyAr, SpecialtyEn, BioAr, BioEn, YearsExperience, AvatarColor, HairStyle, PhotoUrl, IsActive) VALUES
(1, 6, 1, N'أحمد خالد', N'Ahmad Khaled', N'تدرجات دقيقة ولحى',  N'Precision fades & beards',   N'متخصص في التدرجات الدقيقة والقصات الكلاسيكية وتنسيق اللحية.', N'Precision fades, classic cuts and beard styling.', 11, N'#d6a15f', 0, NULL, 1),
(2, 7, 2, N'عمر ناصر',  N'Omar Naser',   N'قصات عصرية وسكين فيد', N'Modern styles & skin fades', N'متخصص في القصات العصرية وتدرجات البشرة النظيفة.',            N'Modern styles and clean skin fades.',             7, N'#a66c35', 0, NULL, 1),
(3, 8, 3, N'ليث حداد',  N'Laith Haddad', N'عناية فاخرة وتصفيف',  N'Premium grooming & styling', N'خبير العناية الرجالية والتصفيف الاحترافي.',                  N'Premium grooming and styling specialist.',        9, N'#8c6a4a', 0, NULL, 1);
SET IDENTITY_INSERT dbo.Barbers OFF;

INSERT dbo.BarberServices (BarberId, ServiceId) VALUES (1,1),(1,2),(1,3),(2,1),(2,2),(2,4),(3,1),(3,3),(3,5);

-- every day 10:00-22:00 (Friday from 12:00) with a one-hour break
INSERT dbo.WorkingHours (BarberId, DayOfWeek, OpenTime, CloseTime, BreakStart, BreakEnd)
SELECT b.BarberId, d.n, CASE WHEN d.n = 5 THEN '12:00' ELSE '10:00' END, '22:00', b.bs, DATEADD(HOUR, 1, b.bs)
FROM (VALUES (1, CAST('15:00' AS TIME)), (2, CAST('14:00' AS TIME)), (3, CAST('16:00' AS TIME))) b(BarberId, bs)
CROSS JOIN (VALUES (0),(1),(2),(3),(4),(5),(6)) d(n);

-- the demo customer's sample history
DECLARE @today DATE = CAST(SYSDATETIME() AS DATE);
DECLARE @d DATETIME2 = CAST(@today AS DATETIME2);
INSERT dbo.Appointments (CustomerId, BarberId, ServiceId, StartsAt, EndsAt, Price, Status, Notes, ReminderSent, ResponseNote, CreatedAt) VALUES
(5, 1, 3, DATEADD(MINUTE, 11*60,    DATEADD(DAY, -24, @d)), DATEADD(MINUTE, 11*60+45,    DATEADD(DAY, -24, @d)), 15, 1, N'Classic low fade',       1, N'Thank you for visiting BARBERX.', SYSUTCDATETIME()),
(5, 2, 4, DATEADD(MINUTE, 16*60+30, DATEADD(DAY, -15, @d)), DATEADD(MINUTE, 17*60+10,    DATEADD(DAY, -15, @d)), 12, 1, N'Clean skin fade',        1, N'Your appointment was completed.', SYSUTCDATETIME()),
(5, 3, 2, DATEADD(MINUTE, 13*60,    DATEADD(DAY, -7,  @d)), DATEADD(MINUTE, 13*60+20,    DATEADD(DAY, -7,  @d)),  7, 2, NULL,                       1, N'This appointment was cancelled.', SYSUTCDATETIME()),
(5, 1, 1, DATEADD(MINUTE, 12*60+30, DATEADD(DAY, 3,   @d)), DATEADD(MINUTE, 13*60,       DATEADD(DAY, 3,   @d)), 10, 0, N'Low taper, please',      0, N'Your appointment is confirmed. We look forward to seeing you.', SYSUTCDATETIME()),
(5, 2, 3, DATEADD(MINUTE, 17*60,    DATEADD(DAY, 8,   @d)), DATEADD(MINUTE, 17*60+45,    DATEADD(DAY, 8,   @d)), 15, 4, N'Please advise on style', 0, NULL, SYSUTCDATETIME());

INSERT dbo.Reviews (AppointmentId, Rating, Comment, CreatedAt) VALUES (1, 5, N'Clean fade, great service.', SYSUTCDATETIME());

INSERT dbo.Messages (AppointmentId, SenderId, Body, CreatedAt, IsRead) VALUES
(4, 6, N'Hello! Thank you for booking with BARBERX. How can I help you?', DATEADD(HOUR, -26, SYSUTCDATETIME()), 1),
(4, 5, N'Hi Ahmad, can we keep the top a bit longer this time?',          DATEADD(HOUR, -25, SYSUTCDATETIME()), 1),
(4, 6, N'Of course — low taper on the sides and we keep the length on top.', DATEADD(HOUR, -24, SYSUTCDATETIME()), 0),
(5, 5, N'Hi Omar, I''m open to a new style. Any suggestions?',             DATEADD(HOUR, -5,  SYSUTCDATETIME()), 0);

INSERT dbo.Notifications (UserId, Type, TitleAr, TitleEn, BodyAr, BodyEn, IsRead, CreatedAt) VALUES
(5, 0, N'أهلاً بك في BARBERX', N'Welcome to BARBERX', N'احجز موعدك الأول خلال ثوانٍ.', N'Book your first appointment in seconds.', 1, SYSUTCDATETIME()),
(5, 6, N'تم تأكيد موعدك', N'Your booking was accepted', N'أحمد خالد أكّد موعدك.', N'Ahmad Khaled confirmed your appointment.', 0, SYSUTCDATETIME()),
(7, 5, N'طلب حجز جديد', N'New booking request', N'Demo Customer طلب قص الشعر واللحية.', N'Demo Customer requested Hair & Beard.', 0, SYSUTCDATETIME());
GO

/* ---------------------------- QUICK CHECKS -------------------------- */
-- SELECT * FROM dbo.vw_BarberRatings;
-- SELECT * FROM dbo.vw_AppointmentDetails ORDER BY StartsAt DESC;
-- EXEC dbo.sp_GetFreeSlots @BarberId = 1, @Date = '2026-12-20', @DurationMinutes = 30;
-- DECLARE @id INT; EXEC dbo.sp_BookAppointment 5, 1, 1, '2026-12-20T18:00', N'test', @id OUTPUT; SELECT @id;
-- EXEC dbo.sp_RespondToRequest @AppointmentId = 5, @BarberId = 2, @Action = 'accept', @Note = N'See you then!';
-- EXEC dbo.sp_BarberDashboard 1;
