package ISIMS.olive_connect.repository;

import ISIMS.olive_connect.entity.MillCapacity;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.data.mongodb.repository.Query;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface MillCapacityRepository extends MongoRepository<MillCapacity, String> {
    Optional<MillCapacity> findByOilMillIdAndDay(String oilMillId, String day);
    List<MillCapacity> findByOilMillIdInAndDay(Collection<String> oilMillIds, String day);
    List<MillCapacity> findByDay(String day);
    // Written out: a derived query can't put two conditions on the same field ("can't add a second 'day' expression")
    @Query("{ 'oilMillId': ?0, 'day': { $gte: ?1, $lte: ?2 } }")
    List<MillCapacity> findDays(String oilMillId, String from, String to);
}
