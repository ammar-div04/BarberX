/* =====================================================================
   BARBERX — SQL Server reports (for the dashboard / graduation report)
   Run after BarberXDb exists (created by the API or by BarberX.sql).
   Status codes: 0 Confirmed, 1 Completed, 2 Cancelled, 3 NoShow, 4 Pending, 5 Declined
   ===================================================================== */
USE BarberXDb;
GO

-- 1) Bookings by status, with their total value
SELECT CASE Status WHEN 0 THEN 'Confirmed' WHEN 1 THEN 'Completed' WHEN 2 THEN 'Cancelled'
                   WHEN 3 THEN 'NoShow' WHEN 4 THEN 'Pending' WHEN 5 THEN 'Declined' END AS StatusName,
       COUNT(*) AS Bookings, SUM(Price) AS TotalValueJOD
FROM dbo.Appointments
GROUP BY Status
ORDER BY Bookings DESC;
GO

-- 2) Revenue and rating per barber (completed visits only)
SELECT b.NameEn AS Barber, s.NameEn AS Salon, COUNT(a.Id) AS CompletedVisits, SUM(a.Price) AS RevenueJOD,
       CAST(AVG(CAST(r.Rating AS DECIMAL(4,2))) AS DECIMAL(3,1)) AS AvgRating
FROM dbo.Barbers b
LEFT JOIN dbo.Salons s       ON s.Id = b.SalonId
LEFT JOIN dbo.Appointments a ON a.BarberId = b.Id AND a.Status = 1
LEFT JOIN dbo.Reviews r      ON r.AppointmentId = a.Id
GROUP BY b.NameEn, s.NameEn
ORDER BY RevenueJOD DESC;
GO

-- 3) Today's schedule for every barber
DECLARE @Day DATE = CAST(SYSDATETIME() AS DATE);
SELECT b.NameEn AS Barber, CONVERT(CHAR(5), a.StartsAt, 108) AS [Time], c.FullName AS Customer,
       sv.NameEn AS Service, DATEDIFF(MINUTE, a.StartsAt, a.EndsAt) AS Minutes, a.Status
FROM dbo.Appointments a
JOIN dbo.Barbers b   ON b.Id = a.BarberId
JOIN dbo.Users c     ON c.Id = a.CustomerId
JOIN dbo.Services sv ON sv.Id = a.ServiceId
WHERE CAST(a.StartsAt AS DATE) = @Day AND a.Status NOT IN (2, 5)
ORDER BY b.NameEn, a.StartsAt;
GO

-- 4) Most requested services (last 30 days)
SELECT sv.NameEn AS Service, COUNT(a.Id) AS Requests, SUM(CASE WHEN a.Status = 1 THEN a.Price ELSE 0 END) AS RevenueJOD
FROM dbo.Services sv
LEFT JOIN dbo.Appointments a ON a.ServiceId = sv.Id AND a.StartsAt >= DATEADD(DAY, -30, SYSDATETIME())
GROUP BY sv.NameEn
ORDER BY Requests DESC;
GO

-- 5) Busiest hours of the day (completed + confirmed)
SELECT DATEPART(HOUR, StartsAt) AS [Hour], COUNT(*) AS Bookings
FROM dbo.Appointments
WHERE Status IN (0, 1)
GROUP BY DATEPART(HOUR, StartsAt)
ORDER BY [Hour];
GO

-- 6) Regular customers (3+ completed visits) — the "Regular" badge in the barber panel
SELECT TOP 20 c.FullName, c.Email, COUNT(*) AS Visits, MAX(a.StartsAt) AS LastVisit
FROM dbo.Appointments a
JOIN dbo.Users c ON c.Id = a.CustomerId
WHERE a.Status = 1
GROUP BY c.FullName, c.Email
HAVING COUNT(*) >= 3
ORDER BY Visits DESC;
GO

-- 7) No-show rate per barber (last 30 days)
SELECT b.NameEn AS Barber,
       SUM(CASE WHEN a.Status = 3 THEN 1 ELSE 0 END) AS NoShows,
       COUNT(*) AS Visits,
       CAST(100.0 * SUM(CASE WHEN a.Status = 3 THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0) AS DECIMAL(5,1)) AS NoShowPercent
FROM dbo.Appointments a
JOIN dbo.Barbers b ON b.Id = a.BarberId
WHERE a.Status IN (1, 3) AND a.StartsAt >= DATEADD(DAY, -30, SYSDATETIME())
GROUP BY b.NameEn;
GO

-- 8) Unread notifications and messages per user
SELECT u.FullName, u.Email,
       (SELECT COUNT(*) FROM dbo.Notifications n WHERE n.UserId = u.Id AND n.IsRead = 0) AS UnreadNotifications,
       (SELECT COUNT(*) FROM dbo.Messages m JOIN dbo.Appointments a ON a.Id = m.AppointmentId
         LEFT JOIN dbo.Barbers b ON b.Id = a.BarberId
        WHERE m.IsRead = 0 AND m.SenderId <> u.Id AND (a.CustomerId = u.Id OR b.UserId = u.Id)) AS UnreadMessages
FROM dbo.Users u
ORDER BY UnreadNotifications DESC;
GO
