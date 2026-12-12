package org.transitclock.api.admin;

import javax.ws.rs.GET;
import javax.ws.rs.Path;
import javax.ws.rs.Produces;
import javax.ws.rs.QueryParam;
import javax.ws.rs.core.MediaType;
import javax.ws.rs.core.Response;
import org.json.JSONObject;
import org.transitclock.reports.AvlJsonQuery;
import org.transitclock.reports.GenericJsonQuery;

@Path("/admin/reports")
public class AdminReportResource {
	@GET
	@Path("/avl")
	@Produces(MediaType.APPLICATION_JSON)
	public Response avl(@QueryParam("agencyId") String agencyId,
			@QueryParam("vehicleId") String vehicleId,
			@QueryParam("beginDate") String beginDate,
			@QueryParam("numDays") String numDays,
			@QueryParam("beginTime") String beginTime,
			@QueryParam("endTime") String endTime) {
		if (!safeId(agencyId) || !safeDate(beginDate) || !safeClock(beginTime) || !safeClock(endTime)
				|| (!empty(vehicleId).isEmpty() && !safeId(vehicleId))) {
			return bad("agencyId, beginDate, and the optional filters must be plain identifiers or times");
		}
		int days = number(numDays, 1, 7);
		if (days < 0) {
			return bad("numDays must be from 1 to 7");
		}
		String json = AvlJsonQuery.getAvlJson(agencyId, empty(vehicleId), beginDate, Integer.toString(days), empty(beginTime), empty(endTime));
		return Response.ok(json).build();
	}

	@GET
	@Path("/last-avl")
	@Produces(MediaType.APPLICATION_JSON)
	public Response lastAvl(@QueryParam("agencyId") String agencyId) {
		if (!safeId(agencyId)) {
			return bad("agencyId is required");
		}
		String sql = "select a.vehicleId as \"vehicleId\", a.maxTime as \"maxTime\", lat, lon from ( "
				+ "SELECT vehicleId, max(time) AS maxTime FROM avlreports WHERE time > now() + '-24 hours' GROUP BY vehicleId) a "
				+ "JOIN AvlReports b ON a.vehicleId=b.vehicleId AND a.maxTime = b.time";
		return Response.ok(GenericJsonQuery.getJsonString(agencyId, sql)).build();
	}

	@GET
	@Path("/schedule-adherence")
	@Produces(MediaType.APPLICATION_JSON)
	public Response schedule(@QueryParam("agencyId") String agencyId,
			@QueryParam("beginDate") String beginDate,
			@QueryParam("numDays") String numDays,
			@QueryParam("allowableEarly") String allowableEarly,
			@QueryParam("allowableLate") String allowableLate) {
		if (!safeId(agencyId) || !safeDate(beginDate)) {
			return bad("agencyId and beginDate are required");
		}
		int days = number(numDays, 1, 31);
		int early = number(allowableEarly, 0, 60);
		int late = number(allowableLate, 0, 60);
		if (days < 0 || early < 0 || late < 0) {
			return bad("numDays, allowableEarly, and allowableLate are out of range");
		}
		String sql = "SELECT "
				+ "COUNT(CASE WHEN scheduledTime-time > (" + early + " * interval '1 minute') THEN 1 END) AS early, "
				+ "COUNT(CASE WHEN scheduledTime-time <= (" + early + " * interval '1 minute') "
				+ "AND time-scheduledTime <= (" + late + " * interval '1 minute') THEN 1 END) AS ontime, "
				+ "COUNT(CASE WHEN time-scheduledTime > (" + late + " * interval '1 minute') THEN 1 END) AS late, "
				+ "COUNT(*) AS total, r.name "
				+ "FROM ArrivalsDepartures ad, Routes r "
				+ "WHERE ad.configrev = r.configrev AND ad.routeShortName = r.shortName AND ad.scheduledTime IS NOT NULL "
				+ "AND ad.time BETWEEN cast(? as timestamp) AND cast(? as timestamp) + INTERVAL '" + days + " day' "
				+ "GROUP BY r.name, r.routeOrder ORDER BY r.routeOrder, r.name";
		try {
			java.util.Date start = org.transitclock.utils.Time.parseDate(beginDate);
			return Response.ok(GenericJsonQuery.getJsonString(agencyId, sql, start, start)).build();
		} catch (java.text.ParseException e) {
			return bad("beginDate must be MM-dd-yyyy");
		}
	}

	private static Response bad(String message) {
		return Response.status(Response.Status.BAD_REQUEST)
				.type(MediaType.APPLICATION_JSON)
				.entity(new JSONObject().put("error", message).toString())
				.build();
	}

	private static String empty(String value) {
		return value == null ? "" : value;
	}

	private static boolean safeId(String value) {
		return value != null && value.matches("[A-Za-z0-9_.:-]{1,80}");
	}

	private static boolean safeDate(String value) {
		return value != null && value.matches("\\d{2}-\\d{2}-\\d{4}");
	}

	private static boolean safeClock(String value) {
		return value == null || value.isEmpty() || value.matches("\\d{2}:\\d{2}");
	}

	private static int number(String value, int min, int max) {
		if (value == null || value.isEmpty()) {
			return min;
		}
		try {
			int parsed = Integer.parseInt(value);
			return parsed < min || parsed > max ? -1 : parsed;
		} catch (NumberFormatException e) {
			return -1;
		}
	}
}
