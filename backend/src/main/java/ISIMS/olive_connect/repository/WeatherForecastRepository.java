package ISIMS.olive_connect.repository;

import ISIMS.olive_connect.entity.WeatherForecast;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.data.mongodb.repository.Query;

import java.util.Optional;
import java.util.List;

public interface WeatherForecastRepository extends MongoRepository<WeatherForecast, String> {
    Optional<WeatherForecast> findByOrchardIdAndDay(String orchardId, String day);

    // Written out: a derived query can't put two conditions on the same field
    @Query("{ 'day': { $gte: ?0, $lte: ?1 } }")
    List<WeatherForecast> findDays(String from, String to);
}
